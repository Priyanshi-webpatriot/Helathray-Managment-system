import prisma from "../prisma/client.js";

/**
 * Helper: Resolve logged-in doctor and their organization membership.
 */
export const getDoctorAndMembership = async (userId) => {
  const doctor = await prisma.doctor.findUnique({
    where: { userId },
    include: {
      orgMemberships: {
        include: {
          organization: true,
          department: true,
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });
  if (!doctor) return { doctor: null, membership: null };

  // Prefer APPROVED ORG_ADMIN membership if multiple exist
  let membership =
    doctor.orgMemberships?.find((m) => m.status === "APPROVED" && m.role === "ORG_ADMIN") ||
    doctor.orgMemberships?.find((m) => m.status === "APPROVED") ||
    doctor.orgMemberships?.[0] ||
    null;

  // Auto-heal if the doctor created an organization but membership row is missing
  if (!membership) {
    const ownedOrg = await prisma.organization.findFirst({
      where: {
        OR: [
          { createdByUserId: userId },
          ...(doctor.organizationId ? [{ id: doctor.organizationId }] : []),
        ],
      },
    });
    if (ownedOrg) {
      const isCreator = ownedOrg.createdByUserId === userId;
      membership = await prisma.organizationMember.upsert({
        where: {
          organizationId_doctorId: {
            organizationId: ownedOrg.id,
            doctorId: doctor.id,
          },
        },
        update: {},
        create: {
          organizationId: ownedOrg.id,
          doctorId: doctor.id,
          userId,
          role: isCreator ? "ORG_ADMIN" : "DOCTOR",
          status: isCreator ? "APPROVED" : "PENDING",
        },
        include: {
          organization: true,
          department: true,
        },
      });
    }
  }

  return { doctor, membership };
};

// PUBLIC: List Multi-Specialty Clinics for Doctor Registration "Join Existing Organization"
export const getPublicOrganizations = async (req, res) => {
  try {
    const q = String(req.query.q || "").trim();
    const orgs = await prisma.organization.findMany({
      where: {
        type: "MULTI_SPECIALTY_CLINIC",
        ...(q
          ? {
              OR: [
                { name: { contains: q } },
                { city: { contains: q } },
              ],
            }
          : {}),
      },
      select: {
        id: true,
        uuid: true,
        name: true,
        type: true,
        city: true,
        state: true,
      },
      orderBy: { name: "asc" },
      take: 100,
    });
    res.json(orgs);
  } catch (error) {
    console.error("getPublicOrganizations error:", error.message);
    res.status(500).json({ error: "Failed to fetch organizations" });
  }
};

// AUTH: Get current doctor's organization, departments, members, and invitations
export const getMyOrganization = async (req, res) => {
  try {
    const userId = Number(req.user?.id);
    const { doctor, membership } = await getDoctorAndMembership(userId);
    if (!doctor) {
      return res.status(404).json({ error: "Doctor profile not found" });
    }

    if (!membership || !membership.organization) {
      return res.json({
        doctor: { id: doctor.id, name: doctor.name, specialty: doctor.specialty },
        membership: null,
        organization: null,
        departments: [],
        members: [],
        invitations: [],
      });
    }

    const orgId = membership.organizationId;

    const [departments, members] = await Promise.all([
      prisma.department.findMany({
        where: { organizationId: orgId },
        orderBy: { name: "asc" },
      }),
      membership.status === "APPROVED"
        ? prisma.organizationMember.findMany({
            where: { organizationId: orgId },
            include: {
              doctor: { select: { id: true, name: true, specialty: true, mobile: true } },
              department: { select: { id: true, name: true } },
            },
            orderBy: { createdAt: "asc" },
          })
        : [],
    ]);

    res.json({
      doctor: { id: doctor.id, name: doctor.name, specialty: doctor.specialty },
      membership: {
        id: membership.id,
        role: membership.role,
        status: membership.status,
        departmentId: membership.departmentId,
        department: membership.department,
      },
      organization: membership.organization,
      departments,
      members,
    });
  } catch (error) {
    console.error("getMyOrganization error:", error.message);
    res.status(500).json({ error: "Failed to fetch organization details" });
  }
};

// ORG_ADMIN: Create a department
export const createDepartment = async (req, res) => {
  try {
    const userId = Number(req.user?.id);
    const { membership } = await getDoctorAndMembership(userId);
    if (!membership || membership.status !== "APPROVED" || membership.role !== "ORG_ADMIN") {
      return res.status(403).json({ error: "Only approved Organization Admins can create departments." });
    }
    if (membership.organization?.type !== "MULTI_SPECIALTY_CLINIC") {
      return res.status(400).json({ error: "Departments are only supported for Multi-Specialty Clinics." });
    }

    const name = String(req.body.name || "").trim();
    const description = req.body.description ? String(req.body.description).trim() : null;
    if (name.length < 2 || name.length > 80) {
      return res.status(400).json({ error: "Department name must be between 2 and 80 characters." });
    }
    if (description && description.length > 300) {
      return res.status(400).json({ error: "Department description must be 300 characters or fewer." });
    }

    const dept = await prisma.department.create({
      data: {
        organizationId: membership.organizationId,
        name,
        description,
      },
    });
    res.status(201).json(dept);
  } catch (error) {
    console.error("createDepartment error:", error.message);
    res.status(500).json({ error: "Failed to create department" });
  }
};

// ORG_ADMIN: Delete a department
export const deleteDepartment = async (req, res) => {
  try {
    const userId = Number(req.user?.id);
    const { membership } = await getDoctorAndMembership(userId);
    if (!membership || membership.status !== "APPROVED" || membership.role !== "ORG_ADMIN") {
      return res.status(403).json({ error: "Only approved Organization Admins can delete departments." });
    }

    const deptId = Number(req.params.id);
    const existing = await prisma.department.findFirst({
      where: { id: deptId, organizationId: membership.organizationId },
    });
    if (!existing) {
      return res.status(404).json({ error: "Department not found in your organization." });
    }

    await prisma.department.delete({ where: { id: deptId } });
    res.json({ message: "Department deleted" });
  } catch (error) {
    console.error("deleteDepartment error:", error.message);
    res.status(500).json({ error: "Failed to delete department" });
  }
};

// ORG_ADMIN: Approve/reject join request, update role, or assign department
export const updateMember = async (req, res) => {
  try {
    const userId = Number(req.user?.id);
    const { membership } = await getDoctorAndMembership(userId);
    if (!membership || membership.status !== "APPROVED" || membership.role !== "ORG_ADMIN") {
      return res.status(403).json({ error: "Only approved Organization Admins can manage members." });
    }
    if (membership.organization?.type !== "MULTI_SPECIALTY_CLINIC") {
      return res.status(400).json({ error: "Team management is only supported for Multi-Specialty Clinics." });
    }

    const memberId = Number(req.params.memberId);
    const target = await prisma.organizationMember.findFirst({
      where: { id: memberId, organizationId: membership.organizationId },
    });
    if (!target) {
      return res.status(404).json({ error: "Member not found in your organization." });
    }

    const updateData = {};
    if (req.body.status && ["APPROVED", "PENDING", "REJECTED"].includes(String(req.body.status).toUpperCase())) {
      updateData.status = String(req.body.status).toUpperCase();
    }
    if (req.body.role && ["ORG_ADMIN", "DOCTOR"].includes(String(req.body.role).toUpperCase())) {
      updateData.role = String(req.body.role).toUpperCase();
    }
    if (req.body.departmentId !== undefined) {
      if (req.body.departmentId === null || req.body.departmentId === "") {
        updateData.departmentId = null;
      } else {
        const dept = await prisma.department.findFirst({
          where: { id: Number(req.body.departmentId), organizationId: membership.organizationId },
        });
        if (!dept) {
          return res.status(400).json({ error: "Invalid department for your organization." });
        }
        updateData.departmentId = dept.id;

        // If the doctor's specialty is unset ("N/A"), sync it to the assigned department name
        const targetDoctor = await prisma.doctor.findUnique({
          where: { id: target.doctorId },
          select: { specialty: true },
        });
        if (!targetDoctor?.specialty || targetDoctor.specialty === "N/A") {
          await prisma.doctor.update({
            where: { id: target.doctorId },
            data: { specialty: dept.name },
          });
        }
      }
    }

    // Keep at least one approved Organization Admin in every organization.
    // Check the resulting state for this member so role changes, rejections,
    // and approvals all preserve the same invariant.
    const nextRole = updateData.role || target.role;
    const nextStatus = updateData.status || target.status;
    const isCurrentApprovedAdmin = target.role === "ORG_ADMIN" && target.status === "APPROVED";
    const isNextApprovedAdmin = nextRole === "ORG_ADMIN" && nextStatus === "APPROVED";
    if (isCurrentApprovedAdmin && !isNextApprovedAdmin) {
      const approvedAdminCount = await prisma.organizationMember.count({
        where: {
          organizationId: membership.organizationId,
          role: "ORG_ADMIN",
          status: "APPROVED",
        },
      });
      if (approvedAdminCount <= 1) {
        return res.status(400).json({
          error: "At least one approved Organization Admin is required. Assign another member as an Organization Admin first.",
        });
      }
    }

    const updated = await prisma.organizationMember.update({
      where: { id: target.id },
      data: updateData,
      include: {
        doctor: { select: { id: true, name: true, specialty: true, mobile: true } },
        department: { select: { id: true, name: true } },
      },
    });

    res.json(updated);
  } catch (error) {
    console.error("updateMember error:", error.message);
    res.status(500).json({ error: "Failed to update organization member" });
  }
};


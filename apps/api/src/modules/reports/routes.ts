import { Router } from "express";
import { asyncHandler } from "../../lib/async-handler";
import { prisma } from "../../lib/prisma";
import { AuthedRequest, requireAuth, requireGarageSetup, requireRoles } from "../../middleware/auth";

export const reportsRouter = Router();

reportsRouter.use(requireAuth, requireGarageSetup, requireRoles("OWNER", "ADVISOR"));

function formatMonth(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function formatDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

reportsRouter.get(
  "/overview",
  asyncHandler(async (req, res) => {
    const user = (req as AuthedRequest).user;
    const garageId = user?.garageId;

    if (!garageId) {
      return res.status(400).json({ message: "Garage context missing" });
    }

    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);

    const [
      jobsByStatus,
      mechanics,
      deliveredInvoices,
      jobsWithCustomer,
      trackedJobs,
      openedJobs,
      estimatesWithAction,
      jobsWithPhotos,
      deliveredJobsWithMargins,
    ] = await Promise.all([
      prisma.jobCard.groupBy({
        by: ["status"],
        where: { garageId },
        _count: { id: true },
      }),
      prisma.user.findMany({
        where: { garageId, role: "MECHANIC" },
        select: {
          id: true,
          name: true,
          assignedJobs: {
            where: { garageId, status: "DELIVERED" },
            select: {
              id: true,
              estimate: { select: { total: true } },
            },
          },
          timerEntries: {
            where: {
              job: { garageId },
              endedAt: { not: null },
            },
            select: { durationMinutes: true },
          },
        },
      }),
      prisma.invoice.findMany({
        where: {
          job: {
            garageId,
            deliveryTime: { not: null, gte: thirtyDaysAgo },
          },
        },
        select: {
          createdAt: true,
          job: {
            select: {
              estimate: {
                select: {
                  total: true,
                  partsRequired: true,
                },
              },
            },
          },
        },
      }),
      prisma.jobCard.findMany({
        where: {
          garageId,
          checkinTime: { gte: sixMonthsAgo },
        },
        select: {
          id: true,
          checkinTime: true,
          vehicle: {
            select: {
              customer: {
                select: { id: true },
              },
            },
          },
        },
        orderBy: { checkinTime: "asc" },
      }),
      prisma.jobCard.count({ where: { garageId, messageDeliveryLogs: { some: { status: "SENT" } } } }),
      prisma.jobCard.count({ where: { garageId, trackingLinkEvents: { some: {} } } }),
      prisma.estimate.findMany({
        where: {
          job: { garageId },
          customerActionAt: { not: null },
        },
        select: {
          createdAt: true,
          customerActionAt: true,
        },
      }),
      prisma.jobCard.findMany({
        where: {
          garageId,
          checkinTime: { gte: sixMonthsAgo },
        },
        select: {
          id: true,
          checkinTime: true,
          photos: {
            where: { stage: "CHECKIN" },
            select: { id: true },
          },
        },
      }),
      prisma.jobCard.findMany({
        where: {
          garageId,
          status: "DELIVERED",
          deliveryTime: { gte: monthStart },
        },
        select: {
          id: true,
          totalCost: true,
          partsCost: true,
          labourCost: true,
          marginPercentage: true,
          estimate: { select: { total: true } },
        },
      }),
    ]);

    const mechanicProductivity = mechanics.map((mechanic) => {
      const totalMinutes = mechanic.timerEntries.reduce((sum, entry) => sum + (entry.durationMinutes ?? 0), 0);
      const revenueGenerated = mechanic.assignedJobs.reduce((sum, j) => sum + Number(j.estimate?.total ?? 0), 0);

      return {
        mechanicId: mechanic.id,
        mechanicName: mechanic.name,
        deliveredJobs: mechanic.assignedJobs.length,
        totalMinutes,
        revenueGenerated: Number(revenueGenerated.toFixed(2)),
      };
    });

    const revenueByDayMap = new Map<string, number>();
    const revenueByServiceTypeMap = new Map<string, number>();

    deliveredInvoices.forEach((invoice) => {
      const total = Number(invoice.job.estimate?.total ?? 0);
      const dayKey = formatDate(invoice.createdAt);
      revenueByDayMap.set(dayKey, (revenueByDayMap.get(dayKey) ?? 0) + total);

      const parts = invoice.job.estimate?.partsRequired?.filter(Boolean) ?? [];
      const tags = parts.length > 0 ? parts : ["General Service"];
      const splitRevenue = total / tags.length;
      tags.forEach((tag) => {
        revenueByServiceTypeMap.set(tag, (revenueByServiceTypeMap.get(tag) ?? 0) + splitRevenue);
      });
    });

    const revenueByDay = Array.from(revenueByDayMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, revenue]) => ({ date, revenue: Number(revenue.toFixed(2)) }));

    const revenueByServiceType = Array.from(revenueByServiceTypeMap.entries())
      .map(([serviceType, revenue]) => ({ serviceType, revenue: Number(revenue.toFixed(2)) }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 10);

    const totalRevenueWindow = deliveredInvoices.reduce((sum, i) => sum + Number(i.job.estimate?.total ?? 0), 0);
    const avgTicketSize = deliveredInvoices.length > 0 ? Number((totalRevenueWindow / deliveredInvoices.length).toFixed(2)) : 0;

    const jobsByCustomer = new Map<string, Date[]>();
    jobsWithCustomer.forEach((job) => {
      const customerId = job.vehicle.customer.id;
      const arr = jobsByCustomer.get(customerId) ?? [];
      arr.push(job.checkinTime);
      jobsByCustomer.set(customerId, arr);
    });

    const repeatCustomers = Array.from(jobsByCustomer.values()).filter((dates) => dates.length > 1).length;
    const repeatCustomerPercent = jobsByCustomer.size > 0 ? (repeatCustomers / jobsByCustomer.size) * 100 : 0;

    const monthBuckets = new Map<string, { totalCustomers: Set<string>; repeatCustomers: Set<string> }>();

    jobsWithCustomer.forEach((job) => {
      const month = formatMonth(job.checkinTime);
      const customerId = job.vehicle.customer.id;

      if (!monthBuckets.has(month)) {
        monthBuckets.set(month, { totalCustomers: new Set(), repeatCustomers: new Set() });
      }

      const bucket = monthBuckets.get(month)!;
      bucket.totalCustomers.add(customerId);

      const customerJobs = jobsByCustomer.get(customerId) ?? [];
      const hasPrior = customerJobs.some((d) => d < new Date(job.checkinTime));
      if (hasPrior) {
        bucket.repeatCustomers.add(customerId);
      }
    });

    const repeatCustomerTrend = Array.from(monthBuckets.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, bucket]) => ({
        month,
        repeatPercent:
          bucket.totalCustomers.size > 0
            ? Number(((bucket.repeatCustomers.size / bucket.totalCustomers.size) * 100).toFixed(2))
            : 0,
      }));

    const trackingLinkOpenRate = trackedJobs > 0 ? Number(((openedJobs / trackedJobs) * 100).toFixed(2)) : 0;

    const approvalByDayMap = new Map<string, { totalHours: number; count: number }>();
    estimatesWithAction.forEach((estimate) => {
      if (!estimate.customerActionAt) return;
      const day = formatDate(estimate.customerActionAt);
      const diffHours = Math.max(
        0,
        (estimate.customerActionAt.getTime() - estimate.createdAt.getTime()) / (1000 * 60 * 60)
      );
      const prev = approvalByDayMap.get(day) ?? { totalHours: 0, count: 0 };
      approvalByDayMap.set(day, { totalHours: prev.totalHours + diffHours, count: prev.count + 1 });
    });

    const estimateApprovalTrend = Array.from(approvalByDayMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, agg]) => ({
        date,
        avgHours: agg.count > 0 ? Number((agg.totalHours / agg.count).toFixed(2)) : 0,
      }));

    const averageEstimateApprovalHours =
      estimateApprovalTrend.length > 0
        ? Number(
            (
              estimateApprovalTrend.reduce((sum, entry) => sum + entry.avgHours, 0) / estimateApprovalTrend.length
            ).toFixed(2)
          )
        : 0;

    const photoByMonth = new Map<string, { compliant: number; total: number }>();
    let totalCompliant = 0;

    jobsWithPhotos.forEach((job) => {
      const month = formatMonth(job.checkinTime);
      const compliant = job.photos.length >= 2;
      if (compliant) totalCompliant += 1;

      const prev = photoByMonth.get(month) ?? { compliant: 0, total: 0 };
      photoByMonth.set(month, {
        compliant: prev.compliant + (compliant ? 1 : 0),
        total: prev.total + 1,
      });
    });

    const photoCompliancePercent =
      jobsWithPhotos.length > 0 ? Number(((totalCompliant / jobsWithPhotos.length) * 100).toFixed(2)) : 0;

    const photoComplianceTrend = Array.from(photoByMonth.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, agg]) => ({
        month,
        compliancePercent: agg.total > 0 ? Number(((agg.compliant / agg.total) * 100).toFixed(2)) : 0,
      }));

    const marginReadyJobs = deliveredJobsWithMargins.filter((j) => j.totalCost !== null || j.marginPercentage !== null);
    const marginSeries = marginReadyJobs.map((job) => {
      const total = Number(job.estimate?.total ?? 0);
      const cost = Number(job.totalCost ?? Number(job.partsCost ?? 0) + Number(job.labourCost ?? 0));
      const marginPercent = total > 0 ? ((total - cost) / total) * 100 : 0;
      return marginPercent;
    });

    const monthlyGrossMarginPercent =
      marginSeries.length > 0
        ? Number((marginSeries.reduce((sum, m) => sum + m, 0) / marginSeries.length).toFixed(2))
        : 0;

    res.json({
      jobsByStatus,
      mechanicProductivity,
      revenueByDay,
      revenueByServiceType,
      avgTicketSize,
      repeatCustomerPercent: Number(repeatCustomerPercent.toFixed(2)),
      repeatCustomerTrend,
      trackingLinkOpenRate,
      averageEstimateApprovalHours,
      estimateApprovalTrend,
      photoCompliancePercent,
      photoComplianceTrend,
      monthlyGrossMarginPercent,
      marginReadyJobs: marginReadyJobs.length,
    });
  })
);

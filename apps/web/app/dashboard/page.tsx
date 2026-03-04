"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { KpiCard } from "../../components/KpiCard";
import { apiFetch } from "../../lib/api";

type Summary = {
  todayJobs: number;
  pendingApprovals: number;
  inProgress: number;
  delivered: number;
  revenueToday: number;
  revenueMonthToDate: number;
};

type TimerEntry = {
  id: string;
  mechanicId: string;
  startedAt: string;
  endedAt: string | null;
  durationMinutes: number | null;
};

type QCChecklist = {
  issueResolved: boolean;
  testDriveCompleted: boolean;
  vehicleCleaned: boolean;
  notes?: string | null;
};

type UploadIntent = {
  storageProvider: "MOCK" | "AWS_S3";
  method: "PUT";
  uploadUrl: string;
  fileUrl: string;
  expiresAt: number;
  headers: Record<string, string>;
  stage: "CHECKIN" | "REPAIR" | "QC";
};

type Job = {
  id: string;
  jobCode: string;
  status: string;
  customerIssues: string;
  trackingToken: string;
  assignedMechanicId?: string | null;
  vehicle: {
    numberPlate: string;
    make: string;
    model: string;
    customer: {
      name: string;
      phone: string;
    };
  };
  estimate?: {
    approvalStatus: string;
    total: string;
  };
  timerEntries: TimerEntry[];
  qcChecklist?: QCChecklist | null;
};

const initialCheckin = {
  customerName: "",
  customerPhone: "",
  vehicleNumber: "",
  make: "",
  model: "",
  odometerReading: 0,
  issuesReported: "",
  photos: [],
  fuelLevel: "Half",
  accessoriesChecklist: ["Spare Wheel", "Tool Kit"],
};

const initialEstimate = {
  jobId: "",
  diagnosisNotes: "",
  partsRequiredCsv: "",
  labourHours: 1,
  partsTotal: 0,
  labourTotal: 0,
  tax: 0,
};

const initialInvoice = {
  jobId: "",
  paymentMode: "Cash",
  paymentStatus: "UNPAID",
  warrantyNotes: "",
  invoiceUrl: "",
};

type QCFormMap = Record<string, { issueResolved: boolean; testDriveCompleted: boolean; vehicleCleaned: boolean; notes: string }>;

export default function DashboardPage() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [checkin, setCheckin] = useState(initialCheckin);
  const [checkinFiles, setCheckinFiles] = useState<File[]>([]);
  const [isUploadingPhotos, setIsUploadingPhotos] = useState(false);
  const [estimateForm, setEstimateForm] = useState(initialEstimate);
  const [invoiceForm, setInvoiceForm] = useState(initialInvoice);
  const [role, setRole] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [qcForms, setQcForms] = useState<QCFormMap>({});
  const [isLoading, setIsLoading] = useState(true);

  const jobOptions = useMemo(
    () => jobs.map((job) => ({ id: job.id, label: `${job.jobCode} - ${job.vehicle.numberPlate}` })),
    [jobs]
  );

  const isSetupLockedError = Boolean(
    error && error.toLowerCase().includes("complete setup wizard")
  );

  async function loadData() {
    try {
      setError(null);
      setIsLoading(true);
      const [summaryData, jobsData] = await Promise.all([
        apiFetch<Summary>("/dashboard/summary"),
        apiFetch<Job[]>("/job-cards"),
      ]);
      setSummary(summaryData);
      setJobs(jobsData);

      const qcState: QCFormMap = {};
      jobsData.forEach((job) => {
        qcState[job.id] = {
          issueResolved: job.qcChecklist?.issueResolved ?? false,
          testDriveCompleted: job.qcChecklist?.testDriveCompleted ?? false,
          vehicleCleaned: job.qcChecklist?.vehicleCleaned ?? false,
          notes: job.qcChecklist?.notes ?? "",
        };
      });
      setQcForms(qcState);

      if (jobsData.length > 0) {
        const defaultJobId = jobsData[0].id;
        setEstimateForm((prev) => ({ ...prev, jobId: prev.jobId || defaultJobId }));
        setInvoiceForm((prev) => ({ ...prev, jobId: prev.jobId || defaultJobId }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load");
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    setRole(localStorage.getItem("garageos_role"));
    const token = localStorage.getItem("garageos_token");
    if (token) {
      try {
        const payload = JSON.parse(atob(token.split(".")[1])) as { id: string };
        setUserId(payload.id);
      } catch {
        setUserId(null);
      }
    }
    loadData();
  }, []);

  function getTotalMinutes(job: Job) {
    const now = Date.now();
    return job.timerEntries.reduce((sum, entry) => {
      if (entry.durationMinutes) return sum + entry.durationMinutes;
      if (entry.endedAt) return sum;
      return sum + Math.max(1, Math.round((now - new Date(entry.startedAt).getTime()) / 60000));
    }, 0);
  }

  function hasRunningTimer(job: Job) {
    return job.timerEntries.some((entry) => entry.mechanicId === userId && entry.endedAt === null);
  }

  async function uploadCheckinPhotos() {
    const uploadedUrls: string[] = [];

    for (const file of checkinFiles) {
      const intent = await apiFetch<UploadIntent>("/media/photos/upload-intent", {
        method: "POST",
        body: JSON.stringify({
          fileName: file.name,
          contentType: file.type || "application/octet-stream",
          stage: "CHECKIN",
        }),
      });

      const uploadResponse = await fetch(intent.uploadUrl, {
        method: intent.method,
        headers: intent.headers,
        body: file,
      });

      if (!uploadResponse.ok) {
        throw new Error("Photo upload failed");
      }

      uploadedUrls.push(intent.fileUrl);
    }

    return uploadedUrls;
  }

  async function submitCheckin(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (checkinFiles.length < 2) {
      setError("Please upload at least 2 check-in photos.");
      return;
    }

    try {
      setIsUploadingPhotos(true);
      const uploadedPhotoUrls = await uploadCheckinPhotos();

      await apiFetch("/job-cards/check-in", {
        method: "POST",
        body: JSON.stringify({
          ...checkin,
          photos: uploadedPhotoUrls,
        }),
      });
      setCheckin(initialCheckin);
      setCheckinFiles([]);
      setSuccess("Job card created successfully.");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Check-in failed");
    } finally {
      setIsUploadingPhotos(false);
    }
  }

  async function submitEstimate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    try {
      await apiFetch(`/estimates/${estimateForm.jobId}`, {
        method: "POST",
        body: JSON.stringify({
          diagnosisNotes: estimateForm.diagnosisNotes,
          partsRequired: estimateForm.partsRequiredCsv
            .split(",")
            .map((part) => part.trim())
            .filter(Boolean),
          labourHours: Number(estimateForm.labourHours),
          partsTotal: Number(estimateForm.partsTotal),
          labourTotal: Number(estimateForm.labourTotal),
          tax: Number(estimateForm.tax),
        }),
      });

      setSuccess("Estimate created and sent for customer approval.");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Estimate creation failed");
    }
  }

  async function submitInvoice(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    try {
      await apiFetch(`/invoices/${invoiceForm.jobId}`, {
        method: "POST",
        body: JSON.stringify({
          paymentMode: invoiceForm.paymentMode,
          paymentStatus: invoiceForm.paymentStatus,
          warrantyNotes: invoiceForm.warrantyNotes || undefined,
          invoiceUrl: invoiceForm.invoiceUrl || undefined,
        }),
      });

      setSuccess("Invoice created. Job moved to READY_FOR_PICKUP.");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invoice creation failed");
    }
  }

  async function updateStatus(jobId: string, toStatus: string) {
    try {
      await apiFetch(`/job-cards/${jobId}/status`, {
        method: "POST",
        body: JSON.stringify({ toStatus }),
      });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Status update failed");
    }
  }

  async function timerAction(jobId: string, action: "START" | "PAUSE" | "COMPLETE") {
    try {
      setError(null);
      setSuccess(null);
      await apiFetch(`/job-cards/${jobId}/timer`, {
        method: "POST",
        body: JSON.stringify({ action }),
      });
      setSuccess(`Timer ${action.toLowerCase()} action recorded.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Timer action failed");
    }
  }

  async function submitQcChecklist(jobId: string) {
    const form = qcForms[jobId];
    if (!form) return;

    try {
      setError(null);
      setSuccess(null);
      await apiFetch(`/job-cards/${jobId}/qc-checklist`, {
        method: "POST",
        body: JSON.stringify(form),
      });
      setSuccess("QC checklist saved.");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "QC checklist update failed");
    }
  }

  return (
    <section>
      <div className="topbar">
        <div>
          <h1 className="page-title">Workshop Dashboard</h1>
          <p className="page-subtitle">Manage check-ins, estimates, invoices, timers, and QC.</p>
        </div>
        <div className="row" style={{ gap: 8 }}>
          {(role === "OWNER" || role === "ADVISOR") && (
            <>
              <Link href="/appointments" className="btn secondary">
                Appointments
              </Link>
              <Link href="/maintenance" className="btn secondary">
                Maintenance
              </Link>
              <Link href="/packages" className="btn secondary">
                Packages
              </Link>
              <Link href="/mechanics" className="btn secondary">
                Mechanics
              </Link>
              <Link href="/customer-v2" className="btn secondary">
                Customer v2
              </Link>
              <Link href="/reports" className="btn secondary">
                Reports
              </Link>
            </>
          )}
          {role === "OWNER" && (
            <Link href="/setup" className="btn secondary">
              Owner Setup & Team
            </Link>
          )}
          {role === "PLATFORM_ADMIN" && (
            <Link href="/admin" className="btn secondary">
              Admin Panel
            </Link>
          )}
        </div>
      </div>

      {error ? (
        isSetupLockedError ? (
          <Link href="/setup" className="notice error" style={{ display: "block", textDecoration: "none" }}>
            {error} Click here to complete setup.
          </Link>
        ) : (
          <p className="notice error">{error}</p>
        )
      ) : null}
      {success ? <p className="notice success">{success}</p> : null}
      {isLoading ? <div className="state-card loading" style={{ marginTop: 12 }}>Loading dashboard data...</div> : null}

      <div className="grid columns-3">
        <KpiCard label="Today's Jobs" value={summary?.todayJobs ?? "-"} />
        <KpiCard label="Pending Approvals" value={summary?.pendingApprovals ?? "-"} />
        <KpiCard label="In Progress" value={summary?.inProgress ?? "-"} />
        <KpiCard label="Delivered" value={summary?.delivered ?? "-"} />
        <KpiCard label="Revenue Today" value={summary?.revenueToday ?? "-"} />
        <KpiCard label="Revenue MTD" value={summary?.revenueMonthToDate ?? "-"} />
      </div>

      <div className="row" style={{ marginTop: 18, alignItems: "flex-start" }}>
        <form className="card" style={{ flex: 1, minWidth: 320 }} onSubmit={submitCheckin}>
          <h3 style={{ marginTop: 0 }}>Vehicle Check-In</h3>
          <div className="grid">
            <input className="input" placeholder="Customer Name" value={checkin.customerName} onChange={(e) => setCheckin((p) => ({ ...p, customerName: e.target.value }))} required />
            <input className="input" placeholder="Phone" value={checkin.customerPhone} onChange={(e) => setCheckin((p) => ({ ...p, customerPhone: e.target.value }))} required />
            <input className="input" placeholder="Vehicle Number" value={checkin.vehicleNumber} onChange={(e) => setCheckin((p) => ({ ...p, vehicleNumber: e.target.value }))} required />
            <input className="input" placeholder="Make" value={checkin.make} onChange={(e) => setCheckin((p) => ({ ...p, make: e.target.value }))} required />
            <input className="input" placeholder="Model" value={checkin.model} onChange={(e) => setCheckin((p) => ({ ...p, model: e.target.value }))} required />
            <textarea className="textarea" placeholder="Issues Reported" value={checkin.issuesReported} onChange={(e) => setCheckin((p) => ({ ...p, issuesReported: e.target.value }))} required />
            <input
              className="input"
              type="file"
              multiple
              accept="image/*"
              onChange={(e) => setCheckinFiles(Array.from(e.target.files ?? []))}
              required
            />
            <p className="muted" style={{ margin: 0 }}>Minimum 2 check-in photos required.</p>
          </div>
          <button type="submit" className="btn primary" style={{ marginTop: 10 }} disabled={isUploadingPhotos}>
            {isUploadingPhotos ? "Uploading Photos..." : "Create Job Card"}
          </button>
        </form>

        <div style={{ flex: 2, minWidth: 360 }} className="grid">
          {(role === "OWNER" || role === "ADVISOR") && (
            <>
              <form className="card" onSubmit={submitEstimate}>
                <h3 style={{ marginTop: 0 }}>Create Estimate</h3>
                <div className="grid">
                  <select className="select" value={estimateForm.jobId} onChange={(e) => setEstimateForm((p) => ({ ...p, jobId: e.target.value }))} required disabled={jobOptions.length === 0}>
                    {jobOptions.map((job) => (
                      <option key={job.id} value={job.id}>
                        {job.label}
                      </option>
                    ))}
                  </select>
                  <textarea className="textarea" placeholder="Diagnosis Notes" value={estimateForm.diagnosisNotes} onChange={(e) => setEstimateForm((p) => ({ ...p, diagnosisNotes: e.target.value }))} required />
                  <input className="input" placeholder="Parts Required (comma separated)" value={estimateForm.partsRequiredCsv} onChange={(e) => setEstimateForm((p) => ({ ...p, partsRequiredCsv: e.target.value }))} required />
                  <div className="row">
                    <input className="input" type="number" min={0} step="0.5" placeholder="Labour Hours" value={estimateForm.labourHours} onChange={(e) => setEstimateForm((p) => ({ ...p, labourHours: Number(e.target.value) }))} required />
                    <input className="input" type="number" min={0} placeholder="Parts Total" value={estimateForm.partsTotal} onChange={(e) => setEstimateForm((p) => ({ ...p, partsTotal: Number(e.target.value) }))} required />
                    <input className="input" type="number" min={0} placeholder="Labour Total" value={estimateForm.labourTotal} onChange={(e) => setEstimateForm((p) => ({ ...p, labourTotal: Number(e.target.value) }))} required />
                    <input className="input" type="number" min={0} placeholder="Tax" value={estimateForm.tax} onChange={(e) => setEstimateForm((p) => ({ ...p, tax: Number(e.target.value) }))} required />
                  </div>
                </div>
                <button type="submit" className="btn primary" style={{ marginTop: 10 }} disabled={jobOptions.length === 0}>
                  Send Estimate
                </button>
                {jobOptions.length === 0 ? <div className="state-card" style={{ marginTop: 10 }}>Create a job card before creating an estimate.</div> : null}
              </form>

              <form className="card" onSubmit={submitInvoice}>
                <h3 style={{ marginTop: 0 }}>Create Invoice</h3>
                <div className="grid">
                  <select className="select" value={invoiceForm.jobId} onChange={(e) => setInvoiceForm((p) => ({ ...p, jobId: e.target.value }))} required disabled={jobOptions.length === 0}>
                    {jobOptions.map((job) => (
                      <option key={job.id} value={job.id}>
                        {job.label}
                      </option>
                    ))}
                  </select>
                  <input className="input" placeholder="Payment Mode (Cash, UPI, Card)" value={invoiceForm.paymentMode} onChange={(e) => setInvoiceForm((p) => ({ ...p, paymentMode: e.target.value }))} required />
                  <select className="select" value={invoiceForm.paymentStatus} onChange={(e) => setInvoiceForm((p) => ({ ...p, paymentStatus: e.target.value }))} required>
                    <option value="UNPAID">UNPAID</option>
                    <option value="PARTIALLY_PAID">PARTIALLY_PAID</option>
                    <option value="PAID">PAID</option>
                  </select>
                  <textarea className="textarea" placeholder="Warranty Notes" value={invoiceForm.warrantyNotes} onChange={(e) => setInvoiceForm((p) => ({ ...p, warrantyNotes: e.target.value }))} />
                  <input className="input" placeholder="Invoice PDF URL (optional)" value={invoiceForm.invoiceUrl} onChange={(e) => setInvoiceForm((p) => ({ ...p, invoiceUrl: e.target.value }))} />
                </div>
                <button type="submit" className="btn primary" style={{ marginTop: 10 }} disabled={jobOptions.length === 0}>
                  Create Invoice
                </button>
                {jobOptions.length === 0 ? <div className="state-card" style={{ marginTop: 10 }}>Create a job card before creating an invoice.</div> : null}
              </form>
            </>
          )}

          <section className="card">
            <h3 style={{ marginTop: 0 }}>Active Job Cards</h3>
            <div className="grid">
              {jobs.map((job) => (
                <article key={job.id} className="card" style={{ borderStyle: "dashed" }}>
                  <div className="row" style={{ justifyContent: "space-between" }}>
                    <strong>{job.jobCode}</strong>
                    <span className="status-pill">{job.status}</span>
                  </div>
                  <p style={{ marginBottom: 6 }}>
                    {job.vehicle.customer.name} - {job.vehicle.numberPlate} ({job.vehicle.make} {job.vehicle.model})
                  </p>
                  <p className="muted" style={{ marginTop: 0 }}>{job.customerIssues}</p>
                  <p className="muted" style={{ marginTop: 0 }}>Total mechanic time: {getTotalMinutes(job)} min</p>

                  {role === "MECHANIC" && job.assignedMechanicId === userId ? (
                    <div className="row">
                      <button className="btn secondary" onClick={() => timerAction(job.id, "START")} disabled={hasRunningTimer(job)}>
                        Start Timer
                      </button>
                      <button className="btn secondary" onClick={() => timerAction(job.id, "PAUSE")} disabled={!hasRunningTimer(job)}>
                        Pause Timer
                      </button>
                      <button className="btn primary" onClick={() => timerAction(job.id, "COMPLETE")} disabled={!hasRunningTimer(job)}>
                        Complete Repair
                      </button>
                    </div>
                  ) : null}

                  {(role === "OWNER" || role === "ADVISOR") && job.status === "QC" ? (
                    <div className="card" style={{ marginTop: 10 }}>
                      <strong>QC Checklist</strong>
                      <div className="stack" style={{ marginTop: 8 }}>
                        <label>
                          <input
                            type="checkbox"
                            checked={qcForms[job.id]?.issueResolved ?? false}
                            onChange={(e) =>
                              setQcForms((prev) => ({
                                ...prev,
                                [job.id]: { ...prev[job.id], issueResolved: e.target.checked },
                              }))
                            }
                          />{" "}
                          Issue Resolved
                        </label>
                        <label>
                          <input
                            type="checkbox"
                            checked={qcForms[job.id]?.testDriveCompleted ?? false}
                            onChange={(e) =>
                              setQcForms((prev) => ({
                                ...prev,
                                [job.id]: { ...prev[job.id], testDriveCompleted: e.target.checked },
                              }))
                            }
                          />{" "}
                          Test Drive Completed
                        </label>
                        <label>
                          <input
                            type="checkbox"
                            checked={qcForms[job.id]?.vehicleCleaned ?? false}
                            onChange={(e) =>
                              setQcForms((prev) => ({
                                ...prev,
                                [job.id]: { ...prev[job.id], vehicleCleaned: e.target.checked },
                              }))
                            }
                          />{" "}
                          Vehicle Cleaned
                        </label>
                        <textarea
                          className="textarea"
                          placeholder="QC notes"
                          value={qcForms[job.id]?.notes ?? ""}
                          onChange={(e) =>
                            setQcForms((prev) => ({
                              ...prev,
                              [job.id]: { ...prev[job.id], notes: e.target.value },
                            }))
                          }
                        />
                        <button className="btn primary" onClick={() => submitQcChecklist(job.id)}>
                          Save QC Checklist
                        </button>
                      </div>
                    </div>
                  ) : null}

                  <div className="row" style={{ marginTop: 10 }}>
                    <a href={`/track/${job.trackingToken}`} style={{ color: "var(--primary)", fontWeight: 600 }}>
                      Customer Tracking Link
                    </a>
                    {(role === "OWNER" || role === "ADVISOR") && (
                      <>
                        <button className="btn secondary" onClick={() => updateStatus(job.id, "QC")}>
                          Move to QC
                        </button>
                        <button className="btn secondary" onClick={() => updateStatus(job.id, "READY_FOR_PICKUP")}>
                          Ready for Pickup
                        </button>
                        <button className="btn primary" onClick={() => updateStatus(job.id, "DELIVERED")}>
                          Delivered
                        </button>
                      </>
                    )}
                  </div>
                </article>
              ))}
              {isLoading ? <div className="state-card loading">Loading active job cards...</div> : null}
              {!isLoading && jobs.length === 0 ? <div className="state-card">No jobs yet. Start with vehicle check-in.</div> : null}
            </div>
          </section>
        </div>
      </div>
    </section>
  );
}

"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { KpiCard } from "../../components/KpiCard";
import { apiFetch } from "../../lib/api";
import { IN_PHONE_PATTERN, normalizeIndianPhoneInput } from "../../lib/phone";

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
  const [pageError, setPageError] = useState<string | null>(null);
  const [pageSuccess, setPageSuccess] = useState<string | null>(null);
  const [checkinError, setCheckinError] = useState<string | null>(null);
  const [checkinSuccess, setCheckinSuccess] = useState<string | null>(null);
  const [estimateError, setEstimateError] = useState<string | null>(null);
  const [estimateSuccess, setEstimateSuccess] = useState<string | null>(null);
  const [invoiceError, setInvoiceError] = useState<string | null>(null);
  const [invoiceSuccess, setInvoiceSuccess] = useState<string | null>(null);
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

  const canCreateCheckin = role === "OWNER" || role === "ADVISOR";

  const isSetupLockedError = Boolean(
    pageError && pageError.toLowerCase().includes("complete setup wizard")
  );

  const checkinPreviews = useMemo(
    () => checkinFiles.map((file) => ({
      name: file.name,
      size: file.size,
      url: URL.createObjectURL(file),
    })),
    [checkinFiles]
  );

  useEffect(() => {
    return () => {
      checkinPreviews.forEach((preview) => URL.revokeObjectURL(preview.url));
    };
  }, [checkinPreviews]);

  function formatFileSize(bytes: number) {
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  }

  function appendCheckinFiles(incoming: FileList | null) {
    if (!incoming) return;
    const nextFiles = Array.from(incoming);
    setCheckinFiles((prev) => {
      const map = new Map<string, File>();
      [...prev, ...nextFiles].forEach((file) => {
        const key = file.name + ":" + file.size + ":" + file.lastModified;
        map.set(key, file);
      });
      return Array.from(map.values());
    });
  }

  async function loadData() {
    try {
      setPageError(null);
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
      setPageError(err instanceof Error ? err.message : "Failed to load");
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

      let uploadResponse: Response;
      try {
        uploadResponse = await fetch(intent.uploadUrl, {
          method: intent.method,
          headers: intent.headers,
          body: file,
        });
      } catch {
        throw new Error("Photo upload failed for " + file.name + ". Upload URL not reachable.");
      }

      if (!uploadResponse.ok) {
        const detail = await uploadResponse.text();
        throw new Error(
          "Photo upload failed for " + file.name + " (" + uploadResponse.status + ")" + (detail ? ": " + detail.slice(0, 140) : "")
        );
      }

      uploadedUrls.push(intent.fileUrl);
    }

    return uploadedUrls;
  }

  async function submitCheckin(e: FormEvent) {
    e.preventDefault();
    setCheckinError(null);
    setCheckinSuccess(null);

    if (!canCreateCheckin) {
      setCheckinError("Forbidden: only Owner or Service Advisor can create job cards.");
      return;
    }

    if (checkinFiles.length < 2) {
      setCheckinError("Please upload at least 2 check-in photos.");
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
      setCheckinSuccess("Job card created successfully.");
      await loadData();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Check-in failed";
      if (message.trim().toLowerCase() === "forbidden") {
        setCheckinError("Forbidden: only Owner or Service Advisor can create job cards.");
      } else {
        setCheckinError(message);
      }
    } finally {
      setIsUploadingPhotos(false);
    }
  }

  async function submitEstimate(e: FormEvent) {
    e.preventDefault();
    setEstimateError(null);
    setEstimateSuccess(null);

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

      setEstimateSuccess("Estimate created and sent for customer approval.");
      await loadData();
    } catch (err) {
      setEstimateError(err instanceof Error ? err.message : "Estimate creation failed");
    }
  }

  async function submitInvoice(e: FormEvent) {
    e.preventDefault();
    setInvoiceError(null);
    setInvoiceSuccess(null);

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

      setInvoiceSuccess("Invoice created. Job moved to READY_FOR_PICKUP.");
      await loadData();
    } catch (err) {
      setInvoiceError(err instanceof Error ? err.message : "Invoice creation failed");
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
      setPageError(err instanceof Error ? err.message : "Status update failed");
    }
  }

  async function timerAction(jobId: string, action: "START" | "PAUSE" | "COMPLETE") {
    try {
      setPageError(null);
      setPageSuccess(null);
      await apiFetch(`/job-cards/${jobId}/timer`, {
        method: "POST",
        body: JSON.stringify({ action }),
      });
      setPageSuccess(`Timer ${action.toLowerCase()} action recorded.`);
      await loadData();
    } catch (err) {
      setPageError(err instanceof Error ? err.message : "Timer action failed");
    }
  }

  async function submitQcChecklist(jobId: string) {
    const form = qcForms[jobId];
    if (!form) return;

    try {
      setPageError(null);
      setPageSuccess(null);
      await apiFetch(`/job-cards/${jobId}/qc-checklist`, {
        method: "POST",
        body: JSON.stringify(form),
      });
      setPageSuccess("QC checklist saved.");
      await loadData();
    } catch (err) {
      setPageError(err instanceof Error ? err.message : "QC checklist update failed");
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

      {pageError ? (
        isSetupLockedError ? (
          <Link href="/setup" className="notice error" style={{ display: "block", textDecoration: "none" }}>
            {pageError} Click here to complete setup.
          </Link>
        ) : (
          <p className="notice error">{pageError}</p>
        )
      ) : null}
      {pageSuccess ? <p className="notice success">{pageSuccess}</p> : null}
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
            <label className="field">
              <span className="field-label">Customer Name</span>
              <input className="input" placeholder="Ravi Kumar" value={checkin.customerName} onChange={(e) => setCheckin((p) => ({ ...p, customerName: e.target.value }))} required />
            </label>
            <label className="field">
              <span className="field-label">Phone</span>
              <div className="phone-input">
                <span className="phone-prefix">+91</span>
                <input
                  className="input phone-control"
                  placeholder="8248034405"
                  value={checkin.customerPhone}
                  onChange={(e) => setCheckin((p) => ({ ...p, customerPhone: normalizeIndianPhoneInput(e.target.value) }))}
                  inputMode="numeric"
                  pattern={IN_PHONE_PATTERN}
                  maxLength={10}
                  required
                />
              </div>
            </label>
            <label className="field">
              <span className="field-label">Vehicle Number</span>
              <input className="input" placeholder="TN01AB1234" value={checkin.vehicleNumber} onChange={(e) => setCheckin((p) => ({ ...p, vehicleNumber: e.target.value }))} required />
            </label>
            <label className="field">
              <span className="field-label">Make</span>
              <input className="input" placeholder="Honda" value={checkin.make} onChange={(e) => setCheckin((p) => ({ ...p, make: e.target.value }))} required />
            </label>
            <label className="field">
              <span className="field-label">Model</span>
              <input className="input" placeholder="City" value={checkin.model} onChange={(e) => setCheckin((p) => ({ ...p, model: e.target.value }))} required />
            </label>
            <label className="field">
              <span className="field-label">Issues Reported</span>
              <textarea className="textarea" placeholder="Customer complaints" value={checkin.issuesReported} onChange={(e) => setCheckin((p) => ({ ...p, issuesReported: e.target.value }))} required />
            </label>
            <label className="field">
              <span className="field-label">Check-In Photos</span>
              <input
                className="input"
                type="file"
                multiple
                accept="image/*"
                onChange={(e) => appendCheckinFiles(e.target.files)}
                required
              />
            </label>
            <p className="muted" style={{ margin: 0 }}>Minimum 2 check-in photos required.</p>
            {checkinFiles.length > 0 ? (
              <div className="stack" style={{ marginTop: 8 }}>
                <p className="muted" style={{ margin: 0 }}>{checkinFiles.length} file(s) selected</p>
                <div className="grid columns-3">
                  {checkinPreviews.map((preview) => {
                    const unsupportedPreview = /\.(heic|heif)$/i.test(preview.name);
                    return (
                      <div key={preview.url} className="card" style={{ padding: 10 }}>
                        {unsupportedPreview ? (
                          <div className="state-card" style={{ height: 100, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12 }}>
                            Preview unavailable for HEIC/HEIF
                          </div>
                        ) : (
                          <img src={preview.url} alt={preview.name} style={{ width: "100%", height: 100, objectFit: "cover", borderRadius: 10 }} />
                        )}
                        <p className="muted" style={{ margin: "8px 0 0", fontSize: 12 }}>{preview.name}</p>
                        <p className="muted" style={{ margin: "4px 0 0", fontSize: 12 }}>{formatFileSize(preview.size)}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : null}
            {checkinError ? <p className="notice error" style={{ marginTop: 8 }}>{checkinError}</p> : null}
            {checkinSuccess ? <p className="notice success" style={{ marginTop: 8 }}>{checkinSuccess}</p> : null}
          </div>
          <button type="submit" className="btn primary" style={{ marginTop: 10 }} disabled={isUploadingPhotos || !canCreateCheckin}>
            {isUploadingPhotos ? "Uploading Photos..." : "Create Job Card"}
          </button>
        </form>

        <div style={{ flex: 2, minWidth: 360 }} className="grid">
          {(role === "OWNER" || role === "ADVISOR") && (
            <>
              <form className="card" onSubmit={submitEstimate}>
                <h3 style={{ marginTop: 0 }}>Create Estimate</h3>
                <div className="grid">
                  <label className="field">
                    <span className="field-label">Job Card</span>
                    <select className="select" value={estimateForm.jobId} onChange={(e) => setEstimateForm((p) => ({ ...p, jobId: e.target.value }))} required disabled={jobOptions.length === 0}>
                      {jobOptions.map((job) => (
                        <option key={job.id} value={job.id}>
                          {job.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="field">
                    <span className="field-label">Diagnosis Notes</span>
                    <textarea className="textarea" placeholder="Observed issues and findings" value={estimateForm.diagnosisNotes} onChange={(e) => setEstimateForm((p) => ({ ...p, diagnosisNotes: e.target.value }))} required />
                  </label>
                  <label className="field">
                    <span className="field-label">Parts Required</span>
                    <input className="input" placeholder="Brake pads, oil filter" value={estimateForm.partsRequiredCsv} onChange={(e) => setEstimateForm((p) => ({ ...p, partsRequiredCsv: e.target.value }))} required />
                  </label>
                  <div className="row">
                    <label className="field" style={{ flex: 1 }}>
                      <span className="field-label">Labour Hours</span>
                      <input className="input" type="number" min={0} step="0.5" value={estimateForm.labourHours} onChange={(e) => setEstimateForm((p) => ({ ...p, labourHours: Number(e.target.value) }))} required />
                    </label>
                    <label className="field" style={{ flex: 1 }}>
                      <span className="field-label">Parts Total</span>
                      <input className="input" type="number" min={0} value={estimateForm.partsTotal} onChange={(e) => setEstimateForm((p) => ({ ...p, partsTotal: Number(e.target.value) }))} required />
                    </label>
                    <label className="field" style={{ flex: 1 }}>
                      <span className="field-label">Labour Total</span>
                      <input className="input" type="number" min={0} value={estimateForm.labourTotal} onChange={(e) => setEstimateForm((p) => ({ ...p, labourTotal: Number(e.target.value) }))} required />
                    </label>
                    <label className="field" style={{ flex: 1 }}>
                      <span className="field-label">Tax</span>
                      <input className="input" type="number" min={0} value={estimateForm.tax} onChange={(e) => setEstimateForm((p) => ({ ...p, tax: Number(e.target.value) }))} required />
                    </label>
                  </div>
                </div>
                <button type="submit" className="btn primary" style={{ marginTop: 10 }} disabled={jobOptions.length === 0}>
                  Send Estimate
                </button>
                {estimateError ? <p className="notice error" style={{ marginTop: 8 }}>{estimateError}</p> : null}
                {estimateSuccess ? <p className="notice success" style={{ marginTop: 8 }}>{estimateSuccess}</p> : null}
                {jobOptions.length === 0 ? <div className="state-card" style={{ marginTop: 10 }}>Create a job card before creating an estimate.</div> : null}
              </form>

              <form className="card" onSubmit={submitInvoice}>
                <h3 style={{ marginTop: 0 }}>Create Invoice</h3>
                <div className="grid">
                  <label className="field">
                    <span className="field-label">Job Card</span>
                    <select className="select" value={invoiceForm.jobId} onChange={(e) => setInvoiceForm((p) => ({ ...p, jobId: e.target.value }))} required disabled={jobOptions.length === 0}>
                      {jobOptions.map((job) => (
                        <option key={job.id} value={job.id}>
                          {job.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="field">
                    <span className="field-label">Payment Mode</span>
                    <input className="input" placeholder="Cash, UPI, Card" value={invoiceForm.paymentMode} onChange={(e) => setInvoiceForm((p) => ({ ...p, paymentMode: e.target.value }))} required />
                  </label>
                  <label className="field">
                    <span className="field-label">Payment Status</span>
                    <select className="select" value={invoiceForm.paymentStatus} onChange={(e) => setInvoiceForm((p) => ({ ...p, paymentStatus: e.target.value }))} required>
                      <option value="UNPAID">UNPAID</option>
                      <option value="PARTIALLY_PAID">PARTIALLY_PAID</option>
                      <option value="PAID">PAID</option>
                    </select>
                  </label>
                  <label className="field">
                    <span className="field-label">Warranty Notes</span>
                    <textarea className="textarea" placeholder="Warranty terms and notes" value={invoiceForm.warrantyNotes} onChange={(e) => setInvoiceForm((p) => ({ ...p, warrantyNotes: e.target.value }))} />
                  </label>
                  <label className="field">
                    <span className="field-label">Invoice PDF URL (Optional)</span>
                    <input className="input" placeholder="https://..." value={invoiceForm.invoiceUrl} onChange={(e) => setInvoiceForm((p) => ({ ...p, invoiceUrl: e.target.value }))} />
                  </label>
                </div>
                <button type="submit" className="btn primary" style={{ marginTop: 10 }} disabled={jobOptions.length === 0}>
                  Create Invoice
                </button>
                {invoiceError ? <p className="notice error" style={{ marginTop: 8 }}>{invoiceError}</p> : null}
                {invoiceSuccess ? <p className="notice success" style={{ marginTop: 8 }}>{invoiceSuccess}</p> : null}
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
                        <label className="field">
                          <span className="field-label">QC Notes</span>
                          <textarea
                            className="textarea"
                            placeholder="Observations from quality check"
                            value={qcForms[job.id]?.notes ?? ""}
                            onChange={(e) =>
                              setQcForms((prev) => ({
                                ...prev,
                                [job.id]: { ...prev[job.id], notes: e.target.value },
                              }))
                            }
                          />
                        </label>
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

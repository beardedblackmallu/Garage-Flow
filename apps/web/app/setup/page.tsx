"use client";

import { FormEvent, useEffect, useState } from "react";
import { apiFetch } from "../../lib/api";
import { IN_PHONE_PATTERN, normalizeIndianPhoneInput } from "../../lib/phone";

type GarageSetupPayload = {
  standardServices: Array<{ name: string; basePrice: number }>;
  labourTemplates: Array<{ title: string; hourlyRate: number }>;
  logoUrl?: string;
};

type TeamMemberPayload = {
  name: string;
  phone: string;
  email?: string;
  role: "ADVISOR" | "MECHANIC";
  password: string;
};

type TeamMember = {
  id: string;
  name: string;
  phone: string;
  email?: string;
  role: "OWNER" | "ADVISOR" | "MECHANIC" | "PLATFORM_ADMIN";
};

export default function SetupPage() {
  const [setupPayload, setSetupPayload] = useState<GarageSetupPayload>({
    standardServices: [{ name: "Oil Change", basePrice: 1500 }],
    labourTemplates: [{ title: "General Labour", hourlyRate: 600 }],
    logoUrl: "",
  });
  const [teamForm, setTeamForm] = useState<TeamMemberPayload>({
    name: "",
    phone: "",
    email: "",
    role: "ADVISOR",
    password: "",
  });
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [isLoadingMembers, setIsLoadingMembers] = useState(true);
  const [setupMessage, setSetupMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadUsers() {
    try {
      setIsLoadingMembers(true);
      const users = await apiFetch<TeamMember[]>("/users");
      setTeamMembers(users);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load users");
    } finally {
      setIsLoadingMembers(false);
    }
  }

  useEffect(() => {
    loadUsers();
  }, []);

  async function submitSetup(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSetupMessage(null);

    try {
      await apiFetch("/garages/setup", {
        method: "POST",
        body: JSON.stringify({
          ...setupPayload,
          logoUrl: setupPayload.logoUrl?.trim() || undefined,
        }),
      });
      setSetupMessage("Setup wizard completed successfully.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Setup failed");
    }
  }

  async function createTeamMember(e: FormEvent) {
    e.preventDefault();
    setError(null);

    try {
      await apiFetch("/users", {
        method: "POST",
        body: JSON.stringify({
          ...teamForm,
          email: teamForm.email?.trim() || undefined,
        }),
      });

      setTeamForm({ name: "", phone: "", email: "", role: "ADVISOR", password: "" });
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "User creation failed");
    }
  }

  return (
    <section className="grid">
      <div className="card">
        <h1 className="page-title">Setup Wizard & Team</h1>
        <p className="page-subtitle">Configure default services and add advisor/mechanic accounts.</p>
        {error ? <p className="notice error" style={{ marginTop: 12 }}>{error}</p> : null}
        {setupMessage ? <p className="notice success" style={{ marginTop: 12 }}>{setupMessage}</p> : null}
      </div>

      <div className="row" style={{ alignItems: "flex-start" }}>
        <form className="card" style={{ flex: 1, minWidth: 340 }} onSubmit={submitSetup}>
          <h3 style={{ marginTop: 0 }}>Garage Setup</h3>
          <div className="stack">
            <label className="field">
              <span className="field-label">Standard Service Name</span>
              <input
                className="input"
                placeholder="Oil Change"
                value={setupPayload.standardServices[0].name}
                onChange={(e) =>
                  setSetupPayload((prev) => ({
                    ...prev,
                    standardServices: [{ ...prev.standardServices[0], name: e.target.value }],
                  }))
                }
                required
              />
            </label>
            <label className="field">
              <span className="field-label">Base Price (INR)</span>
              <input
                className="input"
                type="number"
                min={1}
                value={setupPayload.standardServices[0].basePrice}
                onChange={(e) =>
                  setSetupPayload((prev) => ({
                    ...prev,
                    standardServices: [{ ...prev.standardServices[0], basePrice: Number(e.target.value) }],
                  }))
                }
                required
              />
            </label>
            <label className="field">
              <span className="field-label">Labour Template</span>
              <input
                className="input"
                placeholder="General Labour"
                value={setupPayload.labourTemplates[0].title}
                onChange={(e) =>
                  setSetupPayload((prev) => ({
                    ...prev,
                    labourTemplates: [{ ...prev.labourTemplates[0], title: e.target.value }],
                  }))
                }
                required
              />
            </label>
            <label className="field">
              <span className="field-label">Hourly Rate (INR)</span>
              <input
                className="input"
                type="number"
                min={1}
                value={setupPayload.labourTemplates[0].hourlyRate}
                onChange={(e) =>
                  setSetupPayload((prev) => ({
                    ...prev,
                    labourTemplates: [{ ...prev.labourTemplates[0], hourlyRate: Number(e.target.value) }],
                  }))
                }
                required
              />
            </label>
            <label className="field">
              <span className="field-label">Logo URL (Optional)</span>
              <input
                className="input"
                placeholder="https://..."
                value={setupPayload.logoUrl}
                onChange={(e) => setSetupPayload((prev) => ({ ...prev, logoUrl: e.target.value }))}
              />
            </label>
          </div>

          <button className="btn primary" type="submit" style={{ marginTop: 12 }}>
            Complete Setup
          </button>
        </form>

        <form className="card" style={{ flex: 1, minWidth: 340 }} onSubmit={createTeamMember}>
          <h3 style={{ marginTop: 0 }}>Create Team Member</h3>
          <div className="stack">
            <label className="field">
              <span className="field-label">Name</span>
              <input
                className="input"
                placeholder="Arun"
                value={teamForm.name}
                onChange={(e) => setTeamForm((prev) => ({ ...prev, name: e.target.value }))}
                required
              />
            </label>
            <label className="field">
              <span className="field-label">Phone</span>
              <div className="phone-input">
                <span className="phone-prefix">+91</span>
                <input
                  className="input phone-control"
                  placeholder="8248034405"
                  value={teamForm.phone}
                  onChange={(e) => setTeamForm((prev) => ({ ...prev, phone: normalizeIndianPhoneInput(e.target.value) }))}
                  inputMode="numeric"
                  pattern={IN_PHONE_PATTERN}
                  maxLength={10}
                  required
                />
              </div>
            </label>
            <label className="field">
              <span className="field-label">Email (Optional)</span>
              <input
                className="input"
                type="email"
                placeholder="advisor@garage.com"
                value={teamForm.email}
                onChange={(e) => setTeamForm((prev) => ({ ...prev, email: e.target.value }))}
              />
            </label>
            <label className="field">
              <span className="field-label">Role</span>
              <select
                className="select"
                value={teamForm.role}
                onChange={(e) => setTeamForm((prev) => ({ ...prev, role: e.target.value as "ADVISOR" | "MECHANIC" }))}
              >
                <option value="ADVISOR">Service Advisor</option>
                <option value="MECHANIC">Mechanic</option>
              </select>
            </label>
            <label className="field">
              <span className="field-label">Temporary Password</span>
              <input
                className="input"
                type="password"
                placeholder="Minimum 6 characters"
                value={teamForm.password}
                onChange={(e) => setTeamForm((prev) => ({ ...prev, password: e.target.value }))}
                required
              />
            </label>
          </div>

          <button className="btn primary" type="submit" style={{ marginTop: 12 }}>
            Add Team Member
          </button>

          <div className="grid" style={{ marginTop: 14 }}>
            {isLoadingMembers ? <div className="state-card loading">Loading team members...</div> : null}
            {!isLoadingMembers && teamMembers.map((user) => (
              <div key={user.id} className="card" style={{ borderStyle: "dashed" }}>
                <strong>{user.name}</strong>
                <p className="muted" style={{ margin: "4px 0 0" }}>
                  {user.role} - {user.phone}
                </p>
              </div>
            ))}
            {!isLoadingMembers && teamMembers.length === 0 ? <div className="state-card">No team members created yet.</div> : null}
          </div>
        </form>
      </div>
    </section>
  );
}

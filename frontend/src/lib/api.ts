import { API_BASE } from "./utils";
import { ResearchSessionState, SessionSummary } from "@/types/research";

export interface UploadedPaperAck {
  session_id: string;
  paper: {
    id: string;
    title: string;
    filename: string;
    num_pages: number;
    sections_found: string[];
    references_found: number;
    arxiv_id?: string | null;
    doi?: string | null;
  };
}

export async function fetchSessions(): Promise<SessionSummary[]> {
  const res = await fetch(`${API_BASE}/api/sessions`);
  if (!res.ok) throw new Error("Failed to load sessions");
  return res.json();
}

export async function fetchSessionById(
  sessionId: string
): Promise<{ state: ResearchSessionState }> {
  const res = await fetch(`${API_BASE}/api/sessions/${sessionId}`);
  if (!res.ok) throw new Error("Failed to load session");
  return res.json();
}

export async function uploadPdfFile(
  file: File,
  sessionId?: string
): Promise<UploadedPaperAck> {
  const formData = new FormData();
  formData.append("file", file);
  const url = sessionId
    ? `${API_BASE}/api/upload-pdf?session_id=${encodeURIComponent(sessionId)}`
    : `${API_BASE}/api/upload-pdf`;
  const res = await fetch(url, {
    method: "POST",
    body: formData,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "PDF upload failed");
  }
  return res.json();
}

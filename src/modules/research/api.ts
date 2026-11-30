import { apiClient } from "@/lib/api-client";

export interface ChartResponse {
  symbol: string;
  interval: string;
  range: string;
  from: string;
  to: string;
  series: Record<string, Array<Record<string, unknown>>>;
}

export interface ChatMessageOut {
  id: string;
  role: string;
  content: string;
  tool_calls: Array<Record<string, unknown>>;
  data: Record<string, unknown>;
  model: string | null;
  tokens: number | null;
  latency_ms: number | null;
  created_at: string;
}

export interface ChatSessionOut {
  id: string;
  title: string;
  model: string;
  message_count: number;
  last_message_at: string | null;
  pinned: boolean;
  archived: boolean;
  created_at: string;
}

export interface ChatReply {
  session: ChatSessionOut;
  user_message: ChatMessageOut;
  assistant_message: ChatMessageOut;
}

export interface InsightOut {
  id: string;
  period: string;
  period_start: string;
  period_end: string;
  title: string;
  summary: string;
  highlights: string[];
  metrics: Record<string, unknown>;
  performers: Record<string, unknown>;
  generated_by: string;
  in_progress: boolean;
  updated_at: string | null;
}

export interface SessionDetailOut extends ChatSessionOut {
  messages: ChatMessageOut[];
}

export interface LibraryOut {
  sessions: ChatSessionOut[];
  saved_reports: Array<{ id: string; title: string; symbol: string | null; status: string; format: string }>;
  trending_topics: Array<{ topic?: string; name?: string; count?: number }>;
  latest_insight: InsightOut | null;
  assistant_mode: string;
}

export const researchApi = {
  charts: (symbol: string, metrics = "price,sentiment,whale") =>
    apiClient.get<ChartResponse>(
      `/research/charts/${encodeURIComponent(symbol)}?metrics=${encodeURIComponent(metrics)}`
    ),
  library: () => apiClient.get<LibraryOut>("/research/library"),
  listSessions: () => apiClient.get<ChatSessionOut[]>("/research/chat/sessions"),
  createSession: (title?: string) =>
    apiClient.post<ChatSessionOut>("/research/chat/sessions", { title: title ?? null }),
  sessionDetail: (id: string) => apiClient.get<SessionDetailOut>(`/research/chat/sessions/${encodeURIComponent(id)}`),
  sendMessage: (sessionId: string, content: string) =>
    apiClient.post<ChatReply>(`/research/chat/sessions/${encodeURIComponent(sessionId)}/messages`, { content }),
  deleteSession: (id: string) => apiClient.delete<void>(`/research/chat/sessions/${encodeURIComponent(id)}`),
  quickChat: (content: string) =>
    apiClient.post<ChatReply>("/research/chat/quick", { content }),
  insights: () => apiClient.get<InsightOut[]>("/research/insights"),
  exportData: (symbol: string, format: "csv" | "json") =>
    apiClient.get<string>(`/research/export/${encodeURIComponent(symbol)}?format=${format}`),
};

/**
 * @since v4.1 — useConferenceReport Custom Hook
 * React hook to orchestrate conference report request flows.
 *
 * Implements a dual-redundancy state updates tracking system:
 * - Supabase Realtime postgres_changes channel subscription (sub-second reactive).
 * - Graceful interval polling fallback (every 2.5s) to guarantee updates delivery.
 *
 * Automatically triggers an invisible click-download helper when compilation completes.
 * Language: English.
 */

import { useState, useCallback, useRef, useEffect } from "react";
import { supabase } from "@/lib/supabase";

export interface UseConferenceReportResult {
  loading: boolean;
  status: "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED" | "IDLE";
  pdfUrl: string | null;
  errorMessage: string | null;
  totalXmls: number;
  generateReport: (xmlIds: string[], estadoDestino: string) => Promise<void>;
  reset: () => void;
}

export function useConferenceReport(): UseConferenceReportResult {
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<UseConferenceReportResult["status"]>("IDLE");
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [totalXmls, setTotalXmls] = useState(0);

  const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const supabaseChannelRef = useRef<any>(null);

  const reset = useCallback(() => {
    setLoading(false);
    setStatus("IDLE");
    setPdfUrl(null);
    setErrorMessage(null);
    setTotalXmls(0);

    if (pollingIntervalRef.current) {
      clearInterval(pollingIntervalRef.current);
      pollingIntervalRef.current = null;
    }
    if (supabaseChannelRef.current) {
      supabaseChannelRef.current.unsubscribe();
      supabaseChannelRef.current = null;
    }
  }, []);

  // Clean up timers & subscriptions on unmount
  useEffect(() => {
    return () => {
      if (pollingIntervalRef.current) clearInterval(pollingIntervalRef.current);
      if (supabaseChannelRef.current) supabaseChannelRef.current.unsubscribe();
    };
  }, []);

  /**
   * Triggers invisible anchor link to automatically download the compiled PDF.
   */
  const triggerAutoDownload = useCallback((url: string, destState: string) => {
    try {
      const a = document.createElement("a");
      a.href = url;
      a.target = "_blank";
      a.download = `relatorio-conferencia-${destState.toLowerCase()}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (err) {
      console.error("Failed to automatically trigger file download:", err);
    }
  }, []);

  /**
   * Polls the status endpoint as a fallback safety net.
   */
  const startPollingFallback = useCallback((reportId: string, destState: string) => {
    if (pollingIntervalRef.current) return;

    pollingIntervalRef.current = setInterval(async () => {
      try {
        const res = await fetch(`/api/reports/conference/${reportId}`);
        if (!res.ok) throw new Error("HTTP error polling report status");

        const data = await res.json();
        
        // Update states if changed
        if (data.status === "COMPLETED") {
          setStatus("COMPLETED");
          setPdfUrl(data.pdfUrl);
          setLoading(false);
          if (pollingIntervalRef.current) {
            clearInterval(pollingIntervalRef.current);
            pollingIntervalRef.current = null;
          }
          if (supabaseChannelRef.current) {
            supabaseChannelRef.current.unsubscribe();
            supabaseChannelRef.current = null;
          }
          if (data.pdfUrl) {
            triggerAutoDownload(data.pdfUrl, destState);
          }
        } else if (data.status === "FAILED") {
          setStatus("FAILED");
          setErrorMessage(data.errorMessage || "Processamento em lote falhou.");
          setLoading(false);
          if (pollingIntervalRef.current) {
            clearInterval(pollingIntervalRef.current);
            pollingIntervalRef.current = null;
          }
          if (supabaseChannelRef.current) {
            supabaseChannelRef.current.unsubscribe();
            supabaseChannelRef.current = null;
          }
        } else {
          setStatus(data.status);
        }
      } catch (err: any) {
        console.warn(`[Report Hook] Polling interval fallback encountered an issue: ${err.message}`);
      }
    }, 2500);
  }, [triggerAutoDownload]);

  const generateReport = useCallback(async (xmlIds: string[], estadoDestino: string) => {
    reset();
    setLoading(true);
    setStatus("PENDING");
    setTotalXmls(xmlIds.length);

    try {
      const res = await fetch("/api/reports/conference", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ xmlIds, estadoDestino }),
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || "Erro de servidor ao iniciar relatório fiscal.");
      }

      // Check if synchronous response (Response is PDF stream)
      const contentType = res.headers.get("Content-Type") || "";
      if (contentType.includes("application/pdf")) {
        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        setStatus("COMPLETED");
        setPdfUrl(url);
        setLoading(false);
        triggerAutoDownload(url, estadoDestino);
        return;
      }

      // Asynchronous Response (Response is Job data)
      const jobData = await res.json();
      const reportId = jobData.reportId;

      // 1. Double Redundancy Setup: Sub-second Supabase Realtime Connection
      try {
        const channel = supabase
          .channel(`report_${reportId}`)
          .on(
            "postgres_changes",
            {
              event: "UPDATE",
              schema: "public",
              table: "relatorios_conferencia",
              filter: `id=eq.${reportId}`,
            },
            (payload) => {
              const updated = payload.new as any;
              setStatus(updated.status);
              
              if (updated.status === "COMPLETED") {
                setPdfUrl(updated.pdf_url);
                setLoading(false);
                if (pollingIntervalRef.current) {
                  clearInterval(pollingIntervalRef.current);
                  pollingIntervalRef.current = null;
                }
                channel.unsubscribe();
                if (updated.pdf_url) {
                  triggerAutoDownload(updated.pdf_url, estadoDestino);
                }
              } else if (updated.status === "FAILED") {
                setErrorMessage(updated.error_message || "Falha ao processar relatório assincronamente.");
                setLoading(false);
                if (pollingIntervalRef.current) {
                  clearInterval(pollingIntervalRef.current);
                  pollingIntervalRef.current = null;
                }
                channel.unsubscribe();
              }
            }
          )
          .subscribe();

        supabaseChannelRef.current = channel;
      } catch (err: any) {
        console.warn(`[Report Hook] Supabase Realtime subscription issue: ${err.message}. Relying on fallback polling.`);
      }

      // 2. Active Fallback Polling (polls status endpoint every 2.5 seconds)
      startPollingFallback(reportId, estadoDestino);

    } catch (err: any) {
      console.error("[Report Hook] Error generating conference report:", err);
      setStatus("FAILED");
      setErrorMessage(err.message || "Erro de comunicação ao iniciar.");
      setLoading(false);
    }
  }, [reset, triggerAutoDownload, startPollingFallback]);

  return {
    loading,
    status,
    pdfUrl,
    errorMessage,
    totalXmls,
    generateReport,
    reset,
  };
}

"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import { Loader2, RefreshCw, AlertCircle, Clock } from "lucide-react";
import { cn } from "@/lib/utils";

// Configure PDF worker
pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

interface DocumentViewerProps {
  documentId: string;
  fileName: string;
  mimeType: string;
}

export function DocumentViewer({ documentId, fileName, mimeType }: DocumentViewerProps) {
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [timeLeft, setTimeLeft] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [numPages, setNumPages] = useState<number | null>(null);
  const [xmlContent, setXmlContent] = useState<string | null>(null);

  const fetchSignedUrl = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/documents/${documentId}/signed-url`);
      const data = await res.json();
      
      if (data.error) throw new Error(data.error);
      
      setSignedUrl(data.url);
      setTimeLeft(data.expiresIn); // 900s
      setError(null);
    } catch (err: any) {
      setError(err.message || "Falha ao carregar visualização");
    } finally {
      setLoading(false);
    }
  }, [documentId]);

  // Initial fetch
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchSignedUrl();
  }, [fetchSignedUrl]);

  // Countdown and Auto-refresh
  useEffect(() => {
    if (timeLeft <= 0) return;

    const timer = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 30) { // Refresh 30 seconds before expiration
          fetchSignedUrl();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [timeLeft, fetchSignedUrl]);

  const onDocumentLoadSuccess = ({ numPages }: { numPages: number }) => {
    setNumPages(numPages);
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  return (
    <div className="flex flex-col h-full bg-slate-900 rounded-xl overflow-hidden shadow-2xl border border-slate-800">
      {/* Viewer Header / Toolbar */}
      <div className="flex items-center justify-between px-4 py-2 bg-slate-800 border-b border-slate-700">
        <h3 className="text-white text-sm font-medium truncate max-w-[200px]">{fileName}</h3>
        
        <div className="flex items-center gap-4">
          <div className={cn(
            "flex items-center gap-2 px-2 py-1 rounded-md text-xs font-mono",
            timeLeft < 60 ? "text-red-400 bg-red-400/10 animate-pulse" : "text-green-400 bg-green-400/10"
          )}>
            <Clock className="w-3 h-3" />
            <span>{formatTime(timeLeft)}</span>
          </div>
          
          <button 
            onClick={fetchSignedUrl}
            className="p-1 hover:bg-slate-700 rounded-md text-slate-300 transition-colors"
            title="Atualizar link"
          >
            <RefreshCw className={cn("w-4 h-4", loading && "animate-spin")} />
          </button>
        </div>
      </div>

      {/* Content Area */}
      <div className="relative flex-1 flex items-center justify-center p-4 overflow-auto scrollbar-hide">
        {loading && !signedUrl && (
          <div className="flex flex-col items-center gap-2">
            <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
            <p className="text-xs text-slate-400">Preparando acesso seguro...</p>
          </div>
        )}

        {error && (
          <div className="flex flex-col items-center gap-2 text-red-400">
            <AlertCircle className="w-8 h-8" />
            <p className="text-sm">{error}</p>
            <button onClick={fetchSignedUrl} className="text-xs underline mt-2">Tentar novamente</button>
          </div>
        )}

        {signedUrl && (
          <>
            {mimeType.includes("pdf") ? (
              <div className="bg-white p-4 shadow-lg rounded-sm">
                <Document 
                  file={signedUrl} 
                  onLoadSuccess={onDocumentLoadSuccess}
                  loading={<Loader2 className="animate-spin" />}
                >
                  <Page pageNumber={1} width={600} renderTextLayer={false} renderAnnotationLayer={false} />
                </Document>
                {numPages && numPages > 1 && (
                  <p className="text-center text-xs text-slate-500 mt-2">Página 1 de {numPages}</p>
                )}
              </div>
            ) : mimeType.includes("image") ? (
              <img 
                src={signedUrl} 
                alt={fileName} 
                className="max-w-full max-h-full object-contain shadow-lg" 
              />
            ) : (mimeType.includes("xml") || fileName.endsWith(".xml")) ? (
              <XMLPreview url={signedUrl} />
            ) : (
              <div className="text-slate-400 text-sm">
                Visualização não disponível para este formato ({mimeType})
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function XMLPreview({ url }: { url: string }) {
  const [content, setContent] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(url)
      .then(res => res.text())
      .then(text => {
        setContent(text);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [url]);

  if (loading) return <Loader2 className="w-6 h-6 animate-spin text-blue-500" />;

  return (
    <div className="w-full h-full bg-[#1e1e1e] p-4 rounded-lg overflow-auto border border-white/5">
      <pre className="text-xs font-mono text-green-400/90 whitespace-pre-wrap break-all leading-relaxed">
        {content || "Falha ao carregar conteúdo do XML."}
      </pre>
    </div>
  );
}

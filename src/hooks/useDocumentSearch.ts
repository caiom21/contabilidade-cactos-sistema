import { useState, useMemo, useEffect } from "react";
import { useDebounce } from "./useDebounce";

export interface Document {
  id: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  documentType: string;
  status: string;
  competencia: string | null;
  createdAt: string;
  client?: {
    nomeRazaoSocial: string;
  };
}

export function useDocumentSearch(initialDocuments: Document[]) {
  const [searchTerm, setSearchTerm] = useState("");
  const debouncedSearch = useDebounce(searchTerm, 300);

  // Grouping Logic
  const groupDocumentsByPeriod = (docs: Document[]) => {
    return docs.reduce((acc, doc) => {
      const date = doc.competencia ? new Date(doc.competencia) : new Date(doc.createdAt);
      const period = `${date.getFullYear()}-${(date.getMonth() + 1).toString().padStart(2, "0")}`;
      
      if (!acc[period]) {
        acc[period] = [];
      }
      acc[period].push(doc);
      return acc;
    }, {} as Record<string, Document[]>);
  };

  const filteredAndGrouped = useMemo(() => {
    let filtered = initialDocuments;
    
    if (debouncedSearch) {
      filtered = initialDocuments.filter(doc => 
        doc.fileName.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
        doc.client?.nomeRazaoSocial.toLowerCase().includes(debouncedSearch.toLowerCase())
      );
    }

    return groupDocumentsByPeriod(filtered);
  }, [initialDocuments, debouncedSearch]);

  return {
    searchTerm,
    setSearchTerm,
    groupedDocuments: filteredAndGrouped,
    rawCount: initialDocuments.length
  };
}

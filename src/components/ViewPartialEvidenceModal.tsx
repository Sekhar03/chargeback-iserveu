import React from 'react';
import {
  X,
  FileText,
  Download,
  CheckCircle2,
  ShieldCheck,
  Eye,
} from 'lucide-react';
import { ChargebackRecord, SupportingDocument } from '../types';

interface ViewPartialEvidenceModalProps {
  record: ChargebackRecord | null;
  isOpen: boolean;
  onClose: () => void;
}

const formatFileSize = (bytes?: number): string => {
  if (!bytes) return 'Uploaded Document';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

export const ViewPartialEvidenceModal: React.FC<ViewPartialEvidenceModalProps> = ({
  record,
  isOpen,
  onClose,
}) => {
  if (!isOpen || !record) return null;

  const total = record.amount;
  const partial = record.partialAmount ?? 0;
  const remaining = Math.max(0, Math.round((total - partial) * 100) / 100);

  const documents: SupportingDocument[] =
    record.partialEvidenceDocuments && record.partialEvidenceDocuments.length > 0
      ? record.partialEvidenceDocuments
      : (record.partialEvidenceFiles || []).map((name) => ({
          name,
          size: 0,
          type: 'application/octet-stream',
        }));

  const handlePreviewFile = (doc: SupportingDocument) => {
    if (!doc.dataUrl) return;
    const win = window.open();
    if (win) {
      if (doc.type.startsWith('image/')) {
        win.document.write(
          `<html><head><title>${doc.name}</title></head><body style="margin:0;display:flex;justify-content:center;align-items:center;min-height:100vh;background:#111;"><img src="${doc.dataUrl}" alt="${doc.name}" style="max-width:100%;max-height:100vh;" /></body></html>`
        );
      } else {
        win.document.write(
          `<html><head><title>${doc.name}</title></head><body style="margin:0;height:100vh;"><iframe src="${doc.dataUrl}" style="border:0;width:100%;height:100%;"></iframe></body></html>`
        );
      }
      win.document.close();
    }
  };

  const handleDownloadFile = (doc: SupportingDocument) => {
    if (doc.dataUrl) {
      const a = document.createElement('a');
      a.href = doc.dataUrl;
      a.download = doc.name;
      a.click();
      return;
    }

    const summaryText = `Supporting Document: ${doc.name}\nDispute ID: ${record.id}\nRRN: ${record.rrn}\nTotal Amount: ₹${total}\nPartial Accepted Amount: ₹${partial}\nRetained Amount: ₹${remaining}\nReason: ${record.partialReason || 'N/A'}\nRemarks: ${record.partialEvidenceRemarks || 'N/A'}\nRecorded At: ${record.partialAcceptedAt || new Date().toISOString()}`;
    const blob = new Blob([summaryText], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = doc.name.endsWith('.pdf') ? doc.name.replace(/\.pdf$/i, '.txt') : doc.name;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-[130] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 max-w-xl w-full overflow-hidden animate-in zoom-in-95 duration-150 my-6">
        {/* Header */}
        <div className="bg-gradient-to-r from-amber-700 via-amber-800 to-amber-900 text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-white/15 rounded-xl">
              <ShieldCheck className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="text-base font-bold">
                Partial Acceptance Details & Supporting Documents
              </h3>
              <p className="text-xs text-amber-200">
                Dispute ID: {record.id} • RRN: {record.rrn}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="text-white/80 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto text-xs">
          {/* Amount Breakdown Bento */}
          <div className="grid grid-cols-3 gap-3 p-4 bg-amber-50/70 border border-amber-200/80 rounded-xl text-center">
            <div>
              <span className="text-[10px] font-bold text-gray-500 uppercase block mb-1">
                Dispute Amount
              </span>
              <span className="text-sm font-bold text-gray-900">
                ₹{total.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </span>
            </div>
            <div className="border-x border-amber-200">
              <span className="text-[10px] font-bold text-emerald-700 uppercase block mb-1">
                Accepted Refund
              </span>
              <span className="text-sm font-bold text-emerald-700">
                ₹{partial.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </span>
            </div>
            <div>
              <span className="text-[10px] font-bold text-amber-800 uppercase block mb-1">
                Retained Portion
              </span>
              <span className="text-sm font-bold text-amber-800">
                ₹{remaining.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </span>
            </div>
          </div>

          {/* Section: Reason */}
          <div className="space-y-1.5 bg-gray-50 border border-gray-200 rounded-xl p-4">
            <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider block">
              Reason Stated For Partial Acceptance
            </span>
            <p className="text-xs font-semibold text-gray-900 leading-relaxed">
              {record.partialReason || 'No partial acceptance reason recorded.'}
            </p>
          </div>

          {/* Section: Attached Supporting Documents */}
          <div className="space-y-2">
            <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider block">
              Attached Supporting Documents ({documents.length})
            </span>
            {documents.length > 0 ? (
              <div className="space-y-2">
                {documents.map((doc, idx) => (
                  <div
                    key={`${doc.name}-${idx}`}
                    className="flex items-center justify-between p-3 bg-white border border-gray-200 rounded-xl hover:border-amber-400 transition-colors shadow-2xs gap-2"
                  >
                    <div className="flex items-center gap-2.5 overflow-hidden pr-2">
                      <div className="p-2 bg-amber-50 text-amber-800 rounded-lg shrink-0">
                        <FileText className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <span
                          className="font-bold text-gray-900 block truncate"
                          title={doc.name}
                        >
                          {doc.name}
                        </span>
                        <span className="text-[10px] text-gray-500">
                          {formatFileSize(doc.size)}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {doc.dataUrl &&
                        (doc.type.startsWith('image/') ||
                          doc.type === 'application/pdf') && (
                          <button
                            type="button"
                            onClick={() => handlePreviewFile(doc)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-lg text-xs font-bold transition-colors cursor-pointer"
                            title="Preview supporting document"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>View</span>
                          </button>
                        )}
                      <button
                        type="button"
                        onClick={() => handleDownloadFile(doc)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 rounded-lg text-xs font-bold transition-colors cursor-pointer"
                        title="Download supporting document"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-gray-500 italic">
                No supporting documents attached.
              </p>
            )}
          </div>

          {/* Evidence Remarks */}
          {record.partialEvidenceRemarks && (
            <div className="p-3 bg-amber-50/50 border border-amber-200/60 rounded-xl space-y-1">
              <span className="text-[10px] font-bold text-amber-900 uppercase tracking-wider block">
                Document Reference / Dispatch Remarks
              </span>
              <p className="text-xs text-gray-700 font-mono">
                {record.partialEvidenceRemarks}
              </p>
            </div>
          )}

          {/* Verification Stamp */}
          <div className="flex items-center gap-2 p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            <span className="text-[11px] font-medium">
              Partial acceptance recorded on NSDL Dispute Management Gateway
              {record.partialAcceptedBy
                ? ` (${record.partialAcceptedBy.toUpperCase()}).`
                : '.'}
            </span>
          </div>

          {/* Close Button */}
          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-2 bg-gray-900 hover:bg-gray-800 text-white font-bold rounded-xl transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

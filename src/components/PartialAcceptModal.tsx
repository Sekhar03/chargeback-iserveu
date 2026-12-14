import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Upload,
  CheckCircle2,
  AlertCircle,
  Percent,
  FileCheck,
  Trash2,
  Info,
  Eye,
} from 'lucide-react';
import {
  ChargebackRecord,
  PartialAcceptDetails,
  SupportingDocument,
  UserType,
} from '../types';

interface PartialAcceptModalProps {
  record: ChargebackRecord | null;
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (recordId: string, details: PartialAcceptDetails) => void;
  userType?: UserType;
}

const PRESET_REASONS = [
  'Partial services delivered / utilized by customer',
  'Partial goods delivered and accepted by customer',
  'Customer agreed to partial settlement / compensation',
  'Partial refund already processed via cash or alternative channel',
  'Damaged / defective portion refunded, intact items retained',
  'Mutual commercial compromise agreed with buyer',
  'Transaction partially verified with merchant proof',
  'Other valid partial resolution justification',
];

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
const ALLOWED_EXTENSIONS = /\.(pdf|png|jpe?g|webp|docx?|xlsx?|csv)$/i;

const formatFileSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const readFileAsDataUrl = (file: File): Promise<SupportingDocument> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      resolve({
        name: file.name,
        size: file.size,
        type: file.type || 'application/octet-stream',
        dataUrl: typeof reader.result === 'string' ? reader.result : undefined,
        uploadedAt: new Date().toISOString(),
      });
    };
    reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
    reader.readAsDataURL(file);
  });

export const PartialAcceptModal: React.FC<PartialAcceptModalProps> = ({
  record,
  isOpen,
  onClose,
  onConfirm,
  userType = 'merchant',
}) => {
  const [partialAmountInput, setPartialAmountInput] = useState<string>('');
  const [reasonCategory, setReasonCategory] = useState<string>('');
  const [reasonDetails, setReasonDetails] = useState<string>('');
  const [evidenceRemarks, setEvidenceRemarks] = useState<string>('');
  const [uploadedDocs, setUploadedDocs] = useState<SupportingDocument[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isReadingFiles, setIsReadingFiles] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen && record) {
      setPartialAmountInput('');
      setReasonCategory('');
      setReasonDetails('');
      setEvidenceRemarks('');
      setUploadedDocs([]);
      setErrorMsg(null);
      setIsDragging(false);
      setIsReadingFiles(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  }, [isOpen, record?.id]);

  if (!isOpen || !record) return null;

  const totalAmount = record.amount;
  const parsedAmount = parseFloat(partialAmountInput);
  const validAmount =
    !Number.isNaN(parsedAmount) && parsedAmount > 0 ? parsedAmount : 0;
  const remainingAmount = Math.max(
    0,
    Math.round((totalAmount - validAmount) * 100) / 100
  );

  const handlePercentagePreset = (percent: number) => {
    const computed = Math.round(((totalAmount * percent) / 100) * 100) / 100;
    setPartialAmountInput(String(computed));
    setErrorMsg(null);
  };

  const processSelectedFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;

    const validFiles: File[] = [];
    const rejectedMessages: string[] = [];

    for (let i = 0; i < fileList.length; i++) {
      const file = fileList[i];
      if (!ALLOWED_EXTENSIONS.test(file.name)) {
        rejectedMessages.push(
          `"${file.name}" has an unsupported format (allowed: PDF, JPG, PNG, WEBP, DOC, XLS, CSV).`
        );
        continue;
      }
      if (file.size > MAX_FILE_SIZE_BYTES) {
        rejectedMessages.push(`"${file.name}" exceeds the 10 MB size limit.`);
        continue;
      }
      validFiles.push(file);
    }

    if (rejectedMessages.length > 0) {
      setErrorMsg(rejectedMessages.join(' '));
    } else {
      setErrorMsg(null);
    }

    if (validFiles.length === 0) return;

    setIsReadingFiles(true);
    try {
      const readDocs = await Promise.all(validFiles.map(readFileAsDataUrl));
      setUploadedDocs((prev) => {
        const existingNames = new Set(prev.map((d) => d.name));
        const uniqueNew = readDocs.filter((d) => !existingNames.has(d.name));
        const updatedExisting = prev.map(
          (oldDoc) => readDocs.find((d) => d.name === oldDoc.name) || oldDoc
        );
        return [...updatedExisting, ...uniqueNew];
      });
    } catch {
      setErrorMsg('Failed to read one or more selected supporting documents.');
    } finally {
      setIsReadingFiles(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    void processSelectedFiles(e.target.files);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    void processSelectedFiles(e.dataTransfer.files);
  };

  const handleRemoveFile = (index: number) => {
    setUploadedDocs((prev) => prev.filter((_, idx) => idx !== index));
  };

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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (
      !partialAmountInput.trim() ||
      Number.isNaN(parsedAmount) ||
      parsedAmount <= 0
    ) {
      setErrorMsg(
        'Please enter a valid partial acceptance amount greater than ₹0.'
      );
      return;
    }

    const roundedAmount = Math.round(parsedAmount * 100) / 100;

    if (roundedAmount >= totalAmount) {
      setErrorMsg(
        `Partial acceptance amount must be less than the total disputed amount of ₹${totalAmount.toLocaleString('en-IN')}. Use full Accept for the entire amount.`
      );
      return;
    }

    if (!reasonDetails.trim()) {
      setErrorMsg('Please enter the reason for partial chargeback acceptance.');
      return;
    }

    if (uploadedDocs.length === 0) {
      setErrorMsg(
        'Please upload at least one supporting document (invoice, proof of delivery, or customer consent).'
      );
      return;
    }

    const fullReason = reasonCategory
      ? `${reasonCategory}: ${reasonDetails.trim()}`
      : reasonDetails.trim();

    onConfirm(record.id, {
      partialAmount: roundedAmount,
      partialReason: fullReason,
      partialEvidenceFiles: uploadedDocs.map((d) => d.name),
      partialEvidenceDocuments: uploadedDocs,
      partialEvidenceRemarks: evidenceRemarks.trim(),
      partialAcceptedBy: userType,
      partialAcceptedAt: new Date().toISOString(),
    });

    onClose();
  };

  return (
    <div className="fixed inset-0 z-[130] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 max-w-2xl w-full overflow-hidden animate-in zoom-in-95 duration-150 my-6">
        {/* Header */}
        <div className="bg-gradient-to-r from-amber-600 via-amber-700 to-amber-800 text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-white/15 rounded-xl backdrop-blur-xs">
              <Percent className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="text-base font-bold tracking-tight">
                Partially Accept Chargeback
              </h3>
              <p className="text-xs text-amber-100 font-medium">
                Enter partial amount, acceptance reason, and supporting documents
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

        {/* Form Body */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="p-6 space-y-6 max-h-[80vh] overflow-y-auto"
        >
          {/* Dispute Summary Pill Box */}
          <div className="bg-amber-50/60 border border-amber-200/80 rounded-xl p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider block">
                Dispute ID
              </span>
              <span className="font-mono font-bold text-gray-900">
                {record.id}
              </span>
            </div>
            <div>
              <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider block">
                RRN
              </span>
              <span className="font-mono font-semibold text-gray-900">
                {record.rrn}
              </span>
            </div>
            <div>
              <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider block">
                Merchant
              </span>
              <span
                className="font-semibold text-gray-900 truncate block"
                title={record.merchantName}
              >
                {record.merchantName}
              </span>
            </div>
            <div>
              <span className="text-[10px] font-bold text-amber-900 uppercase tracking-wider block">
                Total Disputed
              </span>
              <span className="font-bold text-sm text-[#800000]">
                ₹
                {totalAmount.toLocaleString('en-IN', {
                  minimumFractionDigits: 2,
                })}
              </span>
            </div>
          </div>

          {/* Section 1: Partial Amount Selection */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label
                htmlFor="partialAcceptAmountInput"
                className="text-xs font-bold text-gray-800 flex items-center gap-1.5"
              >
                <span>1. Partial Acceptance Amount (Refund to Customer)</span>
                <span className="text-red-500">*</span>
              </label>
              <span className="text-[11px] text-gray-500">
                Must be &gt; ₹0 and &lt; ₹{totalAmount.toLocaleString('en-IN')}
              </span>
            </div>

            <div className="space-y-2.5">
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-gray-500 text-sm">
                  ₹
                </span>
                <input
                  id="partialAcceptAmountInput"
                  type="number"
                  min="0.01"
                  max={totalAmount}
                  step="0.01"
                  value={partialAmountInput}
                  onChange={(e) => {
                    setPartialAmountInput(e.target.value);
                    setErrorMsg(null);
                  }}
                  placeholder={`Enter amount (e.g. ${Math.round(totalAmount / 2)})`}
                  className="w-full pl-8 pr-4 py-2.5 bg-white border border-gray-300 rounded-xl text-sm font-bold text-gray-900 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-amber-500 transition-all"
                  required
                />
              </div>

              {/* Percentage Presets */}
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] text-gray-500 font-medium">
                  Quick Fill:
                </span>
                {[25, 33, 50, 75].map((pct) => {
                  const presetVal =
                    Math.round(((totalAmount * pct) / 100) * 100) / 100;
                  const isActive =
                    validAmount > 0 && Math.abs(validAmount - presetVal) < 0.01;
                  return (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => handlePercentagePreset(pct)}
                      className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-amber-600 text-white shadow-2xs'
                          : 'bg-gray-100 hover:bg-amber-100 hover:text-amber-900 text-gray-700'
                      }`}
                    >
                      {pct}% (₹{presetVal.toLocaleString('en-IN')})
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Split breakdown card */}
            <div className="grid grid-cols-2 gap-3 p-3.5 bg-gray-50 border border-gray-200/90 rounded-xl text-xs">
              <div className="flex items-center justify-between border-r border-gray-200 pr-3">
                <span className="text-gray-600 font-medium">
                  Partial Refund Accepted:
                </span>
                <span className="font-bold text-emerald-700">
                  ₹
                  {validAmount.toLocaleString('en-IN', {
                    minimumFractionDigits: 2,
                  })}
                </span>
              </div>
              <div className="flex items-center justify-between pl-1">
                <span className="text-gray-600 font-medium">
                  Retained / Contested:
                </span>
                <span className="font-bold text-amber-800">
                  ₹
                  {remainingAmount.toLocaleString('en-IN', {
                    minimumFractionDigits: 2,
                  })}
                </span>
              </div>
            </div>
          </div>

          {/* Section 2: Reason for Partial Acceptance (Mandatory) */}
          <div className="space-y-3">
            <label
              htmlFor="partialReasonDetailsInput"
              className="text-xs font-bold text-gray-800 flex items-center gap-1.5"
            >
              <span>2. Reason for Partial Acceptance</span>
              <span className="text-red-500">*</span>
              <span className="text-[10px] text-gray-500 font-normal">
                (Required)
              </span>
            </label>

            {/* Optional Category Tag Dropdown */}
            <select
              aria-label="Reason Category"
              value={reasonCategory}
              onChange={(e) => {
                setReasonCategory(e.target.value);
                setErrorMsg(null);
              }}
              className="w-full bg-white border border-gray-300 rounded-xl px-3.5 py-2.5 text-xs font-medium text-gray-800 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-amber-500 cursor-pointer"
            >
              <option value="">
                -- Select reason category (optional) --
              </option>
              {PRESET_REASONS.map((reason, idx) => (
                <option key={idx} value={reason}>
                  {reason}
                </option>
              ))}
            </select>

            {/* Detailed Explanation */}
            <div>
              <textarea
                id="partialReasonDetailsInput"
                value={reasonDetails}
                onChange={(e) => {
                  setReasonDetails(e.target.value);
                  setErrorMsg(null);
                }}
                placeholder="Enter the reason for accepting partial chargeback (e.g., partial items delivered, mutual settlement agreed with customer, invoice discrepancy details)..."
                rows={3}
                required
                className="w-full bg-white border border-gray-300 rounded-xl p-3 text-xs text-gray-800 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
              />
            </div>
          </div>

          {/* Section 3: Supporting Documents (Mandatory) */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-gray-800 flex items-center gap-1.5">
                <span>3. Supporting Documents</span>
                <span className="text-red-500">*</span>
                <span className="text-[10px] text-gray-500 font-normal">
                  (At least 1 file required)
                </span>
              </label>
              <span className="text-[10px] text-gray-500">
                PDF, JPG, PNG, WEBP, DOC, XLS, CSV up to 10MB
              </span>
            </div>

            {/* Drag & Drop Upload Zone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`border-2 border-dashed rounded-xl p-5 text-center transition-all cursor-pointer ${
                isDragging
                  ? 'border-amber-500 bg-amber-50/50'
                  : 'border-gray-300 hover:border-amber-400 bg-gray-50/60'
              }`}
              onClick={() => fileInputRef.current?.click()}
            >
              <input
                ref={fileInputRef}
                id="partialEvidenceInput"
                type="file"
                multiple
                accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.xls,.xlsx,.csv"
                onChange={handleFileUpload}
                className="hidden"
              />
              <div className="flex flex-col items-center justify-center gap-2 pointer-events-none">
                <div className="p-2.5 bg-amber-100/70 text-amber-800 rounded-full">
                  <Upload className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs font-bold text-gray-800">
                    {isReadingFiles
                      ? 'Reading selected documents...'
                      : 'Click to browse or drag & drop supporting documents'}
                  </p>
                  <p className="text-[11px] text-gray-500 mt-0.5">
                    Proof of partial delivery, customer settlement email/chat, invoice, or refund receipt
                  </p>
                </div>
              </div>
            </div>

            {/* Uploaded File List */}
            {uploadedDocs.length > 0 && (
              <div className="space-y-1.5 pt-1">
                <span className="text-[11px] font-bold text-gray-600 uppercase tracking-wider block">
                  Attached Supporting Documents ({uploadedDocs.length})
                </span>
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {uploadedDocs.map((doc, idx) => (
                    <div
                      key={`${doc.name}-${idx}`}
                      className="flex items-center justify-between p-2.5 bg-amber-50/80 border border-amber-200/70 rounded-lg text-xs"
                    >
                      <div className="flex items-center gap-2 overflow-hidden pr-2">
                        <FileCheck className="w-4 h-4 text-amber-700 shrink-0" />
                        <div className="min-w-0">
                          <span
                            className="font-medium text-gray-800 truncate block"
                            title={doc.name}
                          >
                            {doc.name}
                          </span>
                          <span className="text-[10px] text-gray-500">
                            {formatFileSize(doc.size)}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {doc.dataUrl &&
                          (doc.type.startsWith('image/') ||
                            doc.type === 'application/pdf') && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handlePreviewFile(doc);
                              }}
                              className="text-amber-700 hover:text-amber-900 p-1 transition-colors cursor-pointer"
                              title="Preview document"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                          )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRemoveFile(idx);
                          }}
                          className="text-gray-400 hover:text-red-600 p-1 transition-colors cursor-pointer"
                          title="Remove document"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Document Remarks & Identifier */}
            <div>
              <label
                htmlFor="partialEvidenceRemarksInput"
                className="block text-[11px] font-semibold text-gray-600 mb-1"
              >
                Document Reference / Dispatch Remarks (Optional)
              </label>
              <input
                id="partialEvidenceRemarksInput"
                type="text"
                value={evidenceRemarks}
                onChange={(e) => setEvidenceRemarks(e.target.value)}
                placeholder="e.g. POD Docket #4928190, Customer acceptance email dated 2026-07-28"
                className="w-full bg-white border border-gray-300 rounded-xl px-3.5 py-2 text-xs text-gray-800 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
              />
            </div>
          </div>

          {/* Validation Error Message */}
          {errorMsg && (
            <div
              role="alert"
              className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-center gap-2 text-xs text-red-700"
            >
              <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Policy Notice Box */}
          <div className="p-3.5 bg-blue-50/70 border border-blue-200 rounded-xl flex items-start gap-2.5 text-xs text-blue-900 leading-relaxed">
            <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
            <p>
              On confirming partial acceptance, a refund of{' '}
              <strong>₹{validAmount.toLocaleString('en-IN')}</strong> will be
              recorded for the customer, while the remaining balance of{' '}
              <strong>₹{remainingAmount.toLocaleString('en-IN')}</strong> is
              supported by your submitted reason and documents.
            </p>
          </div>

          {/* Modal Action Footer */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-100">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 border border-gray-300 hover:bg-gray-100 text-gray-700 text-xs font-bold rounded-xl transition-all cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isReadingFiles}
              className="px-6 py-2.5 bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-700 hover:to-amber-800 text-white text-xs font-bold rounded-xl shadow-md transition-all flex items-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Confirm Partial Acceptance</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

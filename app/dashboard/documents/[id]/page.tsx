"use client";

import { use } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/context/auth-context";
import { useDocument } from "@/lib/hooks/use-documents";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  DocumentTypeBadge,
  FileTypeIcon,
  formatFileSize,
  DeleteDocButton,
  DocActions,
} from "@/components/documents/document-actions";
import {
  ArrowLeft,
  FileText,
  User,
  Link2,
  Calendar,
  HardDrive,
  Loader2,
} from "lucide-react";

export default function DocumentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { user: dbUser } = useAuth();
  const router = useRouter();
  const isAdmin = dbUser?.role === "admin" || dbUser?.role === "manager";

  const { data: doc, isLoading } = useDocument(id);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-[#EEAE9D]" />
      </div>
    );
  }

  if (!doc) {
    return (
      <div className="text-center py-20">
        <p className="text-[#5D5D5D]">Document not found</p>
        <Button
          variant="ghost"
          className="mt-4 text-[#EEAE9D]"
          onClick={() => router.push("/dashboard/documents")}
        >
          Back to Documents
        </Button>
      </div>
    );
  }

  const isImage = /\.(jpg|jpeg|png|webp|gif|bmp|tiff)$/i.test(doc.file_name);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => router.push("/dashboard/documents")}
          className="text-[#5D5D5D] hover:text-[#F5F4F4]"
        >
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <FileTypeIcon fileName={doc.file_name} className="h-5 w-5" />
            <h1 className="text-2xl font-bold text-[#F5F4F4] font-[family-name:var(--font-cabin)] truncate">
              {doc.file_name}
            </h1>
          </div>
          <p className="text-[#5D5D5D] text-sm mt-1">Document Details</p>
        </div>
        <DocumentTypeBadge type={doc.document_type} />
        <DocActions fileUrl={doc.file_url} />
        {isAdmin && (
          <DeleteDocButton
            docId={doc.id}
            onDeleted={() => router.push("/dashboard/documents")}
          />
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Preview */}
        <div className="lg:col-span-2">
          <Card className="bg-[#1a1a1a] border-[#333]">
            <CardHeader className="pb-2">
              <CardTitle className="text-[#F5F4F4] text-lg">Preview</CardTitle>
            </CardHeader>
            <CardContent>
              {isImage ? (
                <div className="rounded-lg overflow-hidden border border-[#333]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={doc.file_url}
                    alt={doc.file_name}
                    className="w-full h-auto max-h-[600px] object-contain bg-[#161616]"
                  />
                </div>
              ) : doc.file_name.endsWith(".pdf") ? (
                <div className="rounded-lg overflow-hidden border border-[#333]">
                  <iframe
                    src={doc.file_url}
                    className="w-full h-[600px] bg-white"
                    title={doc.file_name}
                  />
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-20 text-[#5D5D5D]">
                  <FileText className="h-16 w-16 mb-4" />
                  <p>Preview not available for this file type</p>
                  <Button
                    variant="outline"
                    className="mt-4 border-[#333] text-[#F5F4F4]"
                    asChild
                  >
                    <a
                      href={doc.file_url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Open in new tab
                    </a>
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Info */}
        <div className="space-y-4">
          <Card className="bg-[#1a1a1a] border-[#333]">
            <CardHeader className="pb-3">
              <CardTitle className="text-[#F5F4F4] text-lg flex items-center gap-2">
                <FileText className="h-5 w-5 text-[#EEAE9D]" />
                File Info
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <InfoRow label="File Name" value={doc.file_name} />
              <InfoRow label="Type" value={doc.document_type} />
              <InfoRow label="Size" value={formatFileSize(doc.file_size)} />
              <InfoRow label="Storage Path" value={doc.file_path} mono />
            </CardContent>
          </Card>

          <Card className="bg-[#1a1a1a] border-[#333]">
            <CardHeader className="pb-3">
              <CardTitle className="text-[#F5F4F4] text-lg flex items-center gap-2">
                <Link2 className="h-5 w-5 text-[#EEAE9D]" />
                Links
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <InfoRow
                label="Policy"
                value={doc.policy_id || "—"}
                link={
                  doc.policy_id
                    ? `/dashboard/policies/${doc.policy_id}`
                    : undefined
                }
              />
              <InfoRow
                label="Customer"
                value={doc.customer_id || "—"}
                link={
                  doc.customer_id
                    ? `/dashboard/customers/${doc.customer_id}`
                    : undefined
                }
              />
            </CardContent>
          </Card>

          <Card className="bg-[#1a1a1a] border-[#333]">
            <CardHeader className="pb-3">
              <CardTitle className="text-[#F5F4F4] text-lg flex items-center gap-2">
                <Calendar className="h-5 w-5 text-[#EEAE9D]" />
                Metadata
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <InfoRow label="Uploaded By" value={doc.uploaded_by} />
              <InfoRow label="Record ID" value={doc.id} mono />
              {doc.createdAt && (
                <InfoRow
                  label="Created"
                  value={doc.createdAt.toDate().toLocaleString("en-IN")}
                />
              )}
              {doc.updatedAt && (
                <InfoRow
                  label="Updated"
                  value={doc.updatedAt.toDate().toLocaleString("en-IN")}
                />
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

// ---- Helper ----

function InfoRow({
  label,
  value,
  mono,
  link,
}: {
  label: string;
  value: string;
  mono?: boolean;
  link?: string;
}) {
  const router = useRouter();

  return (
    <div className="flex items-start justify-between gap-3">
      <span className="text-sm text-[#5D5D5D] shrink-0">{label}</span>
      {link ? (
        <button
          className="text-sm text-[#EEAE9D] hover:underline text-right truncate"
          onClick={() => router.push(link)}
        >
          {value}
        </button>
      ) : (
        <span
          className={`text-sm text-[#F5F4F4] text-right truncate ${
            mono ? "font-mono text-xs" : ""
          }`}
        >
          {value}
        </span>
      )}
    </div>
  );
}

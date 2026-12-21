import { removeDocument, serveDocument, uploadDocument } from "@/lib/server/finance-documents";

type Context = RouteContext<"/api/finance/contracts/[id]/document">;

export async function GET(_request: Request, { params }: Context) {
  return serveDocument("contract", (await params).id);
}

export async function PUT(request: Request, { params }: Context) {
  return uploadDocument("contract", request, (await params).id);
}

export async function DELETE(_request: Request, { params }: Context) {
  return removeDocument("contract", (await params).id);
}

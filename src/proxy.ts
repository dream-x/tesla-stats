import { NextResponse, type NextRequest } from "next/server";
import { widgetTokenValid } from "@/lib/widget-auth";

export function proxy(request: NextRequest) {
  if (widgetTokenValid(request)) return NextResponse.next();
  return new NextResponse("Widget token required", { status: 401 });
}

export const config = { matcher: "/widget" };

"use client";
import { useRouter } from "next/navigation";
import { PRODUCT } from "@/lib/product";
export function BuyLink({ quantity = 1, children, className = "" }: { quantity?: number; children: React.ReactNode; className?: string }) { const router = useRouter(); return <button className={className} onClick={() => router.push(`/checkout?quantity=${quantity}`)}>{children}</button>; }

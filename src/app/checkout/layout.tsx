import type { Metadata } from "next";
import "./checkout.css";
export const metadata: Metadata = { title: "Checkout — ZORIX", robots: { index: false, follow: false } };
export default function CheckoutLayout({ children }: Readonly<{ children: React.ReactNode }>) { return children; }
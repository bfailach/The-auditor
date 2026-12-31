import { notFound } from "next/navigation";

/** Any address that isn't a page gets this app's own 404, in the language of the address. */
export default function Unknown() {
  notFound();
}

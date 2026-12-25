import { LogoMark } from "@/art/Logo";

/** Shown while a page loads. */
export default function Loading() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-5" role="status" aria-label="Loading">
      <div className="float-y">
        <LogoMark size={64} />
      </div>
      <span className="capsule-loader" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
    </div>
  );
}

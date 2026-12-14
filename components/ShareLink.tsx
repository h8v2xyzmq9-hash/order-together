"use client";
/**
 * 현재 URL(예산 포함) 복사 버튼
 * navigator.clipboard는 HTTPS/localhost에서만 동작 → 실패 시 prompt로 폴백
 */
import { useState } from "react";

export function ShareLink() {
  const [copied, setCopied] = useState(false);

  async function copy() {
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("아래 링크를 복사하세요", url);
    }
  }

  return (
    <button type="button" className="btn btn-sm" onClick={copy} aria-live="polite">
      {copied ? "복사됨 ✓" : "초대 링크 복사"}
    </button>
  );
}

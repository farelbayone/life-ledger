"use client";
import { useEffect } from "react";

/** Jalankan `cb` setiap kali data diubah dari tempat lain (mis. tombol + tambah cepat). */
export function useDataRefresh(cb: () => void) {
  useEffect(() => {
    window.addEventListener("ll:data", cb);
    return () => window.removeEventListener("ll:data", cb);
  }, [cb]);
}

"use client";

import { useEffect } from "react";
import { excludeThisDeviceFromTracking } from "@/lib/track";

// /admin を開いた端末（Basic 認証を通った運営者の端末）からは、以後の計測を送らない
export default function ExcludeFromTracking() {
  useEffect(() => {
    excludeThisDeviceFromTracking();
  }, []);
  return null;
}

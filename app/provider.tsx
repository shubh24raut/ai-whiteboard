"use client";

import React, { useEffect } from "react";
import axios from "axios";
import { useUser } from "@clerk/nextjs";
import { UserContext } from "@/context/userContext";

function Provider({ children }: { children: React.ReactNode }) {
  const { isSignedIn, user } = useUser();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [userDetails, setUserDetails] = React.useState<any>(null);

  useEffect(() => {
    if (!isSignedIn) return;

    let cancelled = false;
    (async () => {
      try {
        const { data } = await axios.post("/api/users");
        if (!cancelled) setUserDetails(data);
      } catch (error) {
        console.error("Failed to sync user:", error);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isSignedIn, user?.id]);

  return (
    <div>
      <UserContext.Provider value={{ userDetails, setUserDetails }}>
        {children}
      </UserContext.Provider>
    </div>
  );
}

export default Provider;

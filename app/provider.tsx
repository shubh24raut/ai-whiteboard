"use client";

import React, { useEffect } from "react";
import axios from "axios";
import { UserContext } from "@/context/userContext";

function Provider({ children }: { children: React.ReactNode }) {
  const [userDetails, setUserDetails] = React.useState<any>(null);

  const createNewUser = async () => {
    try {
      const response = await axios.post("/api/users");
      console.log(response.data);
      setUserDetails(response.data);
    } catch (error) {
      console.error("Error creating new user:", error);
    }
  };

  useEffect(() => {
    createNewUser();
  }, []);

  return (
    <div>
      <UserContext.Provider value={{ userDetails, setUserDetails }}>
        {children}
      </UserContext.Provider>
    </div>
  );
}

export default Provider;

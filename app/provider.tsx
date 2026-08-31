"use client";

import React, { useEffect } from "react";
import axios from "axios";

function Provider({ children }: { children: React.ReactNode }) {
  const createNewUser = async () => {
    try {
      const response = await axios.post("/api/users");
      console.log(response.data);
    } catch (error) {
      console.error("Error creating new user:", error);
    }
  };

  useEffect(() => {
    createNewUser();
  }, []);

  return <div>{children}</div>;
}

export default Provider;

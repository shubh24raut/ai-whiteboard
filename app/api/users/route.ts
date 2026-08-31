import { db, users } from "@/db";
import { currentUser } from "@clerk/nextjs/server";
import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  const user = await currentUser();

  // if user exist

  if (user) {
    const userData = await db
      .select()
      .from(users)
      // @ts-ignore
      .where(eq(user.primaryEmailAddress?.emailAddress, users.email));

    if (userData?.length > 0) {
      return NextResponse.json(userData[0]);
    } else {
      // if user does not exist, create a new user

      const newUser = await db
        .insert(users)
        .values({
          name: user?.fullName,
          email: user?.primaryEmailAddress?.emailAddress ?? "",
        })
        .returning();
      return NextResponse.json(newUser[0]);
    }
  }

  return NextResponse.json({ message: "User not found" }, { status: 404 });
}

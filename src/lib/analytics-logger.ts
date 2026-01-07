
"use client"; // This service will likely be called from client components

import { db } from "@/lib/firebase";
import { collection, addDoc, serverTimestamp } from "firebase/firestore";
import type { InternalAnalyticsEvent, AnalyticsEventType } from "@/lib/types";
import type { User as FirebaseUser } from "firebase/auth";
import type { Store } from "@/lib/types";

interface LogOptions {
  eventName: string;
  eventType: AnalyticsEventType;
  pageOrModule: string;
  details?: Record<string, any>;
  user?: FirebaseUser | null; // Optional: allow passing user directly
  selectedStore?: Store | null; // Optional: allow passing store directly
}

// Function to determine device type (simplified)
const getDeviceType = (): "desktop" | "mobile" | "unknown" => {
  if (typeof window === "undefined") return "unknown";
  const userAgent = navigator.userAgent.toLowerCase();
  const isMobile = /android|webos|iphone|ipad|ipod|blackberry|iemobile|opera mini/i.test(userAgent);
  return isMobile ? "mobile" : "desktop";
};

export async function logAnalyticsEvent(options: LogOptions): Promise<void> {
  const { eventName, eventType, pageOrModule, details, user, selectedStore } = options;

  try {
    const analyticsData: Omit<InternalAnalyticsEvent, "id"> = {
      userId: user?.uid || undefined,
      userEmail: user?.email || undefined,
      timestamp: serverTimestamp(),
      eventType,
      eventName,
      pageOrModule,
      deviceType: getDeviceType(),
      details: details || {},
    };

    // Conditionally add store information to prevent Firestore error with 'undefined'
    if (selectedStore) {
        analyticsData.storeId = selectedStore.id;
        analyticsData.storeName = selectedStore.name;
    }


    await addDoc(collection(db, "internalAnalyticsEvents"), analyticsData);
    // console.log("Analytics event logged:", eventName, analyticsData);
  } catch (error) {
    console.error("Error logging analytics event:", error, { eventName, eventType, pageOrModule, details });
    // Optionally, you could implement a fallback or retry mechanism here,
    // or log to a different system if Firestore fails.
  }
}

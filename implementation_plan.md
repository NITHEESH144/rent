# Rentora Rental Management System - Full Implementation Plan

This document outlines the comprehensive strategy to transform the current Rentora prototype into a production-ready, full-stack Rental Management System with Admin, Owner, and Tenant roles.

Because of the massive scale of these requested features, this plan is divided into logical **Milestones**, which we should tackle sequentially.

## User Review Required

> [!WARNING]
> This is a significant expansion. We will need to implement this in phases. Please review the phases below and let me know if you approve this sequential approach.
> Also, please see the **Open Questions** section below before we proceed.

## Phase 1: Authentication, Data Models & Admin Panel
1. **Authentication Upgrades**
   - Add Google Sign-in to `firebase.ts` and `AuthPage.tsx`.
   - Update `AuthContext` to support an `'admin'` role, alongside `'owner'` and `'tenant'`.
2. **User Profile Expansion**
   - Add fields for profile photo, phone number, verified badge (`isVerified`), and a government ID upload slot in Firebase Storage.
3. **Admin Dashboard Creation**
   - Create `src/modules/admin/AdminDashboard.tsx`.
   - Add tabs for User Management (Approve/Reject/Verify), Property Audits (Flagged/Fraudulent), and Platform Analytics (Total Revenue/Users).
   - Add a global announcement broadcast UI.

## Phase 2: Expanded Dashboards & AI Foundations
1. **Advanced Property Schema**
   - Update the Property interface to include: description, amenities, smart pricing metrics, and location metadata.
2. **Owner Dashboard Enhancements**
   - Implement Occupancy assigning logic.
   - Add "Smart Pricing Suggestion" (initially using an algorithm or direct LLM integration if specified).
   - Expand financial tracking UI (Paid / Due / Late statuses).
3. **Tenant Dashboard Enhancements**
   - Build an advanced filtering menu (Price, City, Amenities).
   - Add a Wishlist Collection (saving favorite property IDs).
   - Implement an "Apply to Rent" flow.

## Phase 3: Payments, Leasing & Maintenance
1. **Payment Integration**
   - Integrate Stripe (or Razorpay) client-side flow.
   - Implement "Pay Rent" action for tenants, which auto-updates Firestore.
   - Implement PDF Invoice generation (using `jspdf`).
2. **Digital Lease Management**
   - Create a dynamic Lease Agreement view.
   - Simple e-signature functionality (saving a digital signature canvas to Storage).
3. **Maintenance System**
   - Create a `maintenance_requests` Firestore collection.
   - Tenant UI to raise tickets (Plumbing/Electrical).
   - Owner UI to update status (Pending/In Progress/Completed).

## Phase 4: Chat enhancements, Trust & Maps
1. **Real-time Messaging 2.0**
   - Add typing indicators (`isTyping` fields in threads).
   - Allow image/file attachment uploads in the chat.
2. **Trust & Rating System**
   - Add a `ratings` collection. Calculate and display average stars on Owner and Tenant profiles.
3. **Maps Integration**
   - Upgrade the current map view to use the official `@react-google-maps/api`.
   - Add "Nearby Properties" markers and Distance calculations.

## Phase 5: PWA, Advanced AI & Notifications
1. **Smart Notifications**
   - Implement in-app alert feeds (Rent due, Lease expiry).
2. **AI Integration**
   - "Smart Property Recommendations" for Tenants.
   - Add an AI chatbot widget using an LLM API.
   - Auto-description generator for Owner property listings.
3. **PWA Conversion**
   - Add `manifest.json` and a service worker for offline caching and mobile installation.

---

## Open Questions

> [!IMPORTANT]
> To proceed smoothly, I need clarification on the following architectural choices:
> 
> 1. **Payments**: Do you prefer Stripe or Razorpay? Also, do we have a Node.js/Firebase Cloud Functions backend set up for the secure payment intents, or should I implement a mocked successful flow for the frontend first?
> 2. **AI Provider**: For the Chatbot, Smart Pricing, and Property Description Generator, should we integrate the **Google Gemini API** or **OpenAI API**? I will need you to provide the API key as an environment variable when we get to this phase.
> 3. **Maps Integration**: Do you currently have a Google Maps API Key ready to be added to the `.env` file for the routing/distance features?

## Verification Plan
After each phase is completed, I will ask you to:
1. Boot the dev server (`npm run dev`).
2. Test the specific UI views (Admin, Owner, Tenant) implemented in that phase.
3. Verify Firestore data reflects the expected schemas before we move to the next phase.

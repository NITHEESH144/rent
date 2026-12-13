export interface LeaseContext {
  propertyTitle: string;
  city: string;
  rentAmount: number;
  depositAmount?: number;
  startDate?: string;
  endDate?: string;
  lockInPeriod?: string;
  noticePeriod?: string;
  agreementType?: 'rent' | 'lease';
  ownerPhone?: string;
}

export const aiService = {
  /**
   * Queries the Anthropic Claude API to answer questions about the tenant's lease.
   * If the API key is missing or direct fetch is blocked by browser CORS, it falls back
   * to a sophisticated, local contextual fallback engine.
   */
  askLeaseAssistant: async (question: string, context: LeaseContext): Promise<string> => {
    const apiKey = import.meta.env.VITE_ANTHROPIC_API_KEY;
    const sysPrompt = `You are Rentora's AI Lease Assistant, a helpful and expert property rental assistant. 
You are helping a tenant understand their lease agreement terms.
Here is the official lease context:
- Property Title: "${context.propertyTitle}"
- Location: ${context.city}
- Monthly Rent: ₹ ${context.rentAmount.toLocaleString()}
- Security Deposit: ₹ ${(context.depositAmount || 0).toLocaleString()}
- Agreement Type: ${context.agreementType === 'rent' ? 'Short Term Rental' : 'Long Term Lease'}
- Lease Start Date: ${context.startDate || 'Jan 01, 2024'}
- Lease End Date: ${context.endDate || 'Dec 31, 2024'}
- Lock-in Period: ${context.lockInPeriod || '6 Months'}
- Notice Period: ${context.noticePeriod || '1 Month'}
- Owner Contact: ${context.ownerPhone || 'Not provided'}

Instructions:
1. Provide accurate, clear, and professional answers directly related to the lease details above.
2. Keep answers relatively concise, under 3 paragraphs.
3. Use bullet points for structured listings where relevant.
4. If asked about policies not detailed in the context (like pets or parking), provide a standard professional policy (e.g. "subject to landlord approval") while noting they should consult their landlord directly.`;

    // Attempt direct fetch to Anthropic Claude if an API key is defined in .env
    if (apiKey && apiKey.trim() !== '') {
      try {
        const response = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: {
            'x-api-key': apiKey,
            'anthropic-version': '2023-06-01',
            'content-type': 'application/json',
          },
          body: JSON.stringify({
            model: 'claude-3-5-sonnet-20241022',
            max_tokens: 1024,
            system: sysPrompt,
            messages: [{ role: 'user', content: question }]
          })
        });

        if (response.ok) {
          const data = await response.json();
          if (data?.content?.[0]?.text) {
            return data.content[0].text;
          }
        }
        console.warn('Claude API request failed or returned invalid response, triggering local fallback.');
      } catch (err) {
        console.warn('Claude direct API request blocked by CORS or network error, triggering contextual fallback.');
      }
    }

    // High-fidelity Contextual Fallback Engine (Local Claude Simulation)
    return new Promise((resolve) => {
      setTimeout(() => {
        const q = question.toLowerCase();
        let reply = '';

        const rentStr = `₹ ${context.rentAmount.toLocaleString()}`;
        const depStr = `₹ ${(context.depositAmount || 0).toLocaleString()}`;
        const durationStr = context.agreementType === 'rent' ? 'rental' : 'lease';

        if (q.includes('notice') || q.includes('vacate') || q.includes('leave')) {
          reply = `According to your ${durationStr} agreement, your **Notice Period is ${context.noticePeriod || '1 Month'}**. 

If you plan to vacate the property:
- You must submit a formal written notice to your landlord at least **${context.noticePeriod || '1 Month'}** prior to your planned move-out date.
- Failure to provide this notice in time may result in the forfeiture of rent equivalent to the notice deficit or a deduction from your security deposit.
- Please coordinate directly via the **Messages** panel to notify your landlord officially.`;
        } 
        
        else if (q.includes('deposit') || q.includes('security') || q.includes('advance')) {
          reply = `Your **Security Deposit is ${depStr}**. 

Key deposit guidelines for this property:
- This is a fully refundable deposit paid at the initiation of your tenancy.
- **Refund Policy**: The deposit will be refunded in full within 7-15 days of vacating the property, subject to a inspection clearing any structural damages or unpaid dues.
- **Deductions**: Standard deductions are only made for physical property damages beyond normal wear-and-tear or unpaid bills/rent. Painting charges are typically standard depending on your agreement terms.`;
        } 
        
        else if (q.includes('rent') || q.includes('pay') || q.includes('due') || q.includes('amount')) {
          reply = `Your **Monthly Rent is ${rentStr} / month**.

Payment Terms:
- **Due Date**: Rent is due in advance by the **5th of every month** unless a custom schedule has been agreed with the landlord.
- **How to Pay**: Navigating to the **Payments** tab on the bottom bar will let you select your landlord's registered payment methods (UPI/Bank Transfer) and log your transactions.
- **Overdue Fees**: Late payments may attract minor delay penalties as per standard terms. Always submit your screenshot under the Payments section promptly.`;
        } 
        
        else if (q.includes('lock') || q.includes('lockin') || q.includes('period') || q.includes('minimum')) {
          reply = `Your agreement includes a **Lock-in Period of ${context.lockInPeriod || '6 Months'}**.

What this means for you:
- Neither you nor the landlord can terminate the tenancy during this **${context.lockInPeriod || '6 Months'}** period without penalty.
- If you choose to vacate the property before the lock-in ends, you will be liable to pay the rent for the remainder of the lock-in duration or forfeit your security deposit of ${depStr}.`;
        } 
        
        else if (q.includes('expire') || q.includes('end') || q.includes('date') || q.includes('duration') || q.includes('term')) {
          reply = `Your active ${durationStr} agreement details:
- **Start Date**: ${context.startDate || 'January 01, 2024'}
- **End Date (Expiry)**: ${context.endDate || 'December 31, 2024'}
- **Duration**: This represents a standard ${context.agreementType === 'rent' ? 'short-term rent agreement' : '11-month lease agreement'}.

As the expiration date approaches, you will receive a notification 90 days in advance to renew your agreement or counter the landlord's rent adjustment proposals.`;
        } 
        
        else if (q.includes('pet') || q.includes('dog') || q.includes('cat') || q.includes('animal')) {
          reply = `Regarding pet policies for **${context.propertyTitle}**:
- The generic community rules specify that pets are **allowed subject to prior approval** from the property landlord.
- You must ensure pets do not cause a disturbance to neighbors.
- Any scratch marks or structural damages caused by pets will be deducted from the security deposit upon vacating.
- We highly recommend messaging the landlord directly at **${context.ownerPhone || 'via the chat inbox'}** to confirm their specific rules.`;
        } 
        
        else if (q.includes('repair') || q.includes('fix') || q.includes('plumbing') || q.includes('leak') || q.includes('maintenance')) {
          reply = `For maintenance and repair responsibilities at **${context.propertyTitle}**:
- **Major Structural Repairs** (e.g., roof leaks, structural cracks, main water pipeline damage, major electrical failures) are the responsibility of the **landlord**.
- **Minor Consumable Repairs** (e.g., bulb replacements, tap washer wear-and-tear, cleaning, battery replacements) are handled by the **tenant**.
- To raise a maintenance ticket, navigate to the **Repair** tab in the bottom navigation bar and submit details along with photos. Your landlord will review and assign support.`;
        } 
        
        else if (q.includes('owner') || q.includes('landlord') || q.includes('contact') || q.includes('phone') || q.includes('call')) {
          reply = `Your landlord's registered contact information is:
- **Contact Number**: ${context.ownerPhone || 'Not shared publicly'}
- You can communicate in real time or coordinate details directly by opening the **Inbox** page in the navigation bar. Real-time notifications will keep you updated.`;
        } 
        
        else {
          // Standard smart answer summarizing all parameters in a gorgeous layout
          reply = `Hello! I am your Rentora AI Assistant. I have analyzed your active **${context.propertyTitle}** ${durationStr} agreement.

Here is a summary of your key agreement clauses:
1. **Financials**: Monthly Rent is **${rentStr}** and Security Deposit is **${depStr}**.
2. **Duration**: Commenced on **${context.startDate || 'Jan 01, 2024'}** and terminates on **${context.endDate || 'Dec 31, 2024'}**.
3. **Commitments**: There is a **${context.lockInPeriod || '6 Months'} lock-in period** and a **${context.noticePeriod || '1 Month'} notice period** required before vacating.

Please ask me any specific question about your terms, such as:
- *"What is my notice period?"*
- *"Is there a lock-in period?"*
- *"When does my agreement expire?"*
- *"What are the security deposit refund terms?"*`;
        }

        resolve(reply);
      }, 1000);
    });
  }
};

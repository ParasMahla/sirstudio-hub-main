import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.55.0";
import { Resend } from "npm:resend@2.0.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface NotificationRequest {
  inquiryId?: string;
  type: 'new_inquiry' | 'inquiry_update';
  inquiryData?: {
    name: string;
    email: string;
    phone?: string;
    service: string;
    message?: string;
    status: string;
    created_at: string;
  };
}

const handler = async (req: Request): Promise<Response> => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const { inquiryId, type, inquiryData }: NotificationRequest = await req.json();

    let inquiry;

    if (inquiryData) {
      // Use provided inquiry data (for immediate notifications)
      inquiry = inquiryData;
    } else if (inquiryId) {
      // Fetch from database (for existing inquiries)
      const { data: dbInquiry, error } = await supabase
        .from('inquiries')
        .select('*')
        .eq('id', inquiryId)
        .single();

      if (error || !dbInquiry) {
        throw new Error('Inquiry not found');
      }
      inquiry = dbInquiry;
    } else {
      throw new Error('Either inquiryId or inquiryData must be provided');
    }

    // For now, just log the notification
    // In production, you would integrate with email service like Resend
    console.log(`Notification ${type} for inquiry:`, {
      id: inquiry.id,
      name: inquiry.name,
      email: inquiry.email,
      service: inquiry.service,
      message: inquiry.message,
      created_at: inquiry.created_at
    });

    // Send actual email using Resend
    const resend = new Resend(Deno.env.get("RESEND_API_KEY"));
    
    const emailSubject = type === 'new_inquiry' 
      ? `🔔 New Inquiry from ${inquiry.name} - SIR STUDIO` 
      : `📝 Inquiry Update - ${inquiry.name} - SIR STUDIO`;
      
    const emailHtml = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f9f9f9;">
        <div style="background-color: white; padding: 30px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1);">
          <h2 style="color: #2563eb; margin-bottom: 20px; border-bottom: 2px solid #e5e7eb; padding-bottom: 10px;">
            ${type === 'new_inquiry' ? '🔔 New Client Inquiry' : '📝 Inquiry Update'}
          </h2>
          
          <div style="background-color: #f8fafc; padding: 20px; border-radius: 8px; margin: 20px 0;">
            <h3 style="color: #374151; margin-top: 0;">Client Details:</h3>
            <p><strong>Name:</strong> ${inquiry.name}</p>
            <p><strong>Email:</strong> <a href="mailto:${inquiry.email}" style="color: #2563eb;">${inquiry.email}</a></p>
            <p><strong>Phone:</strong> ${inquiry.phone ? `<a href="tel:${inquiry.phone}" style="color: #2563eb;">${inquiry.phone}</a>` : 'Not provided'}</p>
            <p><strong>Service Interested:</strong> ${inquiry.service}</p>
            <p><strong>Status:</strong> <span style="background-color: #fef3c7; padding: 4px 8px; border-radius: 4px; color: #92400e;">${inquiry.status}</span></p>
            <p><strong>Submitted:</strong> ${new Date(inquiry.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}</p>
          </div>
          
          ${inquiry.message ? `
          <div style="background-color: #f0f9ff; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #2563eb;">
            <h3 style="color: #374151; margin-top: 0;">Message:</h3>
            <p style="line-height: 1.6; color: #4b5563;">${inquiry.message}</p>
          </div>
          ` : ''}
          
          <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #e5e7eb; text-align: center;">
            <p style="color: #6b7280; font-size: 14px;">
              ${type === 'new_inquiry' ? '⚡ Please respond to this inquiry promptly to maintain client satisfaction.' : '📋 This inquiry has been updated in the system.'}
            </p>
            <p style="color: #9ca3af; font-size: 12px; margin-top: 15px;">
              SIR STUDIO - Premium Academic Services<br>
              <a href="mailto:info@sirstudio.in" style="color: #2563eb;">info@sirstudio.in</a>
            </p>
          </div>
        </div>
      </div>
    `;

    const emailResult = await resend.emails.send({
      from: "SIR STUDIO <noreply@sirstudio.in>",
      to: ["info@sirstudio.in"],
      subject: emailSubject,
      html: emailHtml,
    });

    console.log('Email sent successfully:', emailResult);

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: `${type} notification processed`,
        inquiry: {
          id: inquiry.id,
          name: inquiry.name,
          service: inquiry.service
        }
      }),
      {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          ...corsHeaders,
        },
      }
    );
  } catch (error: any) {
    console.error("Error in send-notification function:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  }
};

serve(handler);
import { Outcome, ReviewStatus } from "@workspace/api-client-react";

export function formatOutcome(outcome: Outcome): string {
  return outcome
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function formatReviewStatus(status: ReviewStatus): string {
  return status
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function getOutcomeColor(outcome: Outcome): string {
  switch (outcome) {
    case "appointment_scheduled":
    case "payment_collected":
    case "issue_resolved":
      return "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400";
    
    case "payment_promised":
    case "callback_requested":
    case "voicemail":
      return "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400";
      
    case "appointment_declined":
    case "payment_refused":
    case "issue_unresolved":
    case "escalation_required":
    case "do_not_call":
      return "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400";
      
    case "wrong_number":
    case "no_connection":
    case "ambiguous":
      return "bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-400";
      
    default:
      return "bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-400";
  }
}

export function getReviewStatusColor(status: ReviewStatus): string {
  switch (status) {
    case "auto_handled":
      return "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400";
    case "needs_review":
      return "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400";
    case "reviewed":
      return "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400";
    default:
      return "bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-400";
  }
}

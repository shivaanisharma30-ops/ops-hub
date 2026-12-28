import { useReminders } from "@/core/reminders/reminderStore";
import { todayStr } from "@/core/utils";
import {
  FINANCE_PAYMENT_CATEGORIES,
  PAYMENT_FOLLOW_UP_INTERVALS,
  useFinanceCompanyProfile,
  useFinanceDailyEntries,
  useFinancePaymentOccurrences,
  useFinancePaymentPlans,
  type FinanceDailyEntry,
  type FinancePaymentPlan,
} from "@/modules/finance/data";

export type NewFinancePaymentPlan = Omit<
  FinancePaymentPlan,
  "id" | "createdAt" | "updatedAt"
>;

export interface ScheduledFinancePayment {
  id: string;
  plan: FinancePaymentPlan;
  dueDate: string;
  paymentDate?: string;
  status: "upcoming" | "overdue" | "paid";
}

const occurrenceKey = (planId: string, dueDate: string) =>
  `${planId}:${dueDate}`;

const reminderLink = (planId: string, dueDate: string) =>
  `/finance/payments#${planId}-${dueDate}`;

const isDateString = (value: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) &&
  new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;

const dateAtMonthlyOffset = (date: string, offset: number) => {
  const [year, month, day] = date.split("-").map(Number);
  const monthIndex = month - 1 + offset;
  const targetYear = year + Math.floor(monthIndex / 12);
  const targetMonth = monthIndex % 12;
  const lastDay = new Date(targetYear, targetMonth + 1, 0).getDate();
  return `${targetYear}-${String(targetMonth + 1).padStart(2, "0")}-${String(
    Math.min(day, lastDay),
  ).padStart(2, "0")}`;
};

const dateOffsetInMonths = (start: string, date: string) => {
  const [startYear, startMonth] = start.split("-").map(Number);
  const [year, month] = date.split("-").map(Number);
  return (year - startYear) * 12 + month - startMonth;
};

const isPlanDueDate = (plan: FinancePaymentPlan, dueDate: string) => {
  if (!isDateString(dueDate)) return false;
  if (plan.repeat === "once") return dueDate === plan.dueDate;
  if (
    dueDate < plan.dueDate ||
    (plan.endDate !== undefined && dueDate > plan.endDate)
  ) {
    return false;
  }

  const monthOffset = dateOffsetInMonths(plan.dueDate, dueDate);
  return (
    monthOffset >= 0 &&
    dateAtMonthlyOffset(plan.dueDate, monthOffset) === dueDate
  );
};

export const getScheduledFinancePayments = (
  plans: FinancePaymentPlan[],
  paidOccurrences: { planId: string; dueDate: string; paymentDate: string }[],
  asOfDate = todayStr(),
): ScheduledFinancePayment[] => {
  const paidByKey = new Map(
    paidOccurrences.map((occurrence) => [
      occurrenceKey(occurrence.planId, occurrence.dueDate),
      occurrence.paymentDate,
    ]),
  );
  const horizon = dateAtMonthlyOffset(asOfDate, 12);

  return plans.flatMap((plan) => {
    const latestDate =
      plan.repeat === "once"
        ? plan.dueDate
        : plan.endDate && plan.endDate < horizon
          ? plan.endDate
          : horizon;
    const throughDate = latestDate < plan.dueDate ? plan.dueDate : latestDate;
    const dueDates: string[] = [];

    for (let offset = 0; ; offset += 1) {
      const dueDate =
        plan.repeat === "once"
          ? plan.dueDate
          : dateAtMonthlyOffset(plan.dueDate, offset);
      if (dueDate > throughDate) break;
      dueDates.push(dueDate);
      if (plan.repeat === "once") break;
    }

    return dueDates.map((dueDate) => {
      const paymentDate = paidByKey.get(occurrenceKey(plan.id, dueDate));
      return {
        id: occurrenceKey(plan.id, dueDate),
        plan,
        dueDate,
        paymentDate,
        status: paymentDate
          ? "paid"
          : dueDate < asOfDate
            ? "overdue"
            : "upcoming",
      };
    });
  });
};

export const createFinancePaymentPlan = (input: NewFinancePaymentPlan) => {
  const payee = input.payee.trim();
  if (
    !payee ||
    !input.ownerId.trim() ||
    !FINANCE_PAYMENT_CATEGORIES.includes(input.category)
  ) {
    throw new Error("Enter a payee and choose a payment category.");
  }
  if (input.repeat !== "once" && input.repeat !== "monthly") {
    throw new Error("Choose a valid payment repeat schedule.");
  }
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    throw new Error("Payment amount must be greater than zero.");
  }
  if (!isDateString(input.dueDate)) {
    throw new Error("Enter a valid payment due date.");
  }
  if (
    input.repeat === "monthly" &&
    input.endDate &&
    (!isDateString(input.endDate) || input.endDate < input.dueDate)
  ) {
    throw new Error("The repeat end date must be on or after the due date.");
  }

  return useFinancePaymentPlans.getState().add({
    ...input,
    payee,
    endDate: input.repeat === "monthly" ? input.endDate : undefined,
  });
};

export const syncFinancePaymentReminder = (
  plan: FinancePaymentPlan,
  dueDate: string,
  paid: boolean,
) => {
  const link = reminderLink(plan.id, dueDate);
  const linkedReminders = useReminders
    .getState()
    .items.filter((reminder) => reminder.link === link);

  if (paid) {
    for (const reminder of linkedReminders) {
      if (reminder.status === "open") {
        useReminders.getState().update(reminder.id, { status: "done" });
      }
    }
    return;
  }

  const reminderDetails = {
    title: `Payment due: ${plan.payee}`,
    category: "payments",
    dueDate,
    intervals: [...PAYMENT_FOLLOW_UP_INTERVALS],
    ownerId: plan.ownerId,
    escalateToId: "u-coo",
    module: "finance",
    status: "open" as const,
    priority: "high" as const,
    link,
  };
  const openReminder = linkedReminders.find(
    (reminder) => reminder.status === "open",
  );

  for (const duplicate of linkedReminders.filter(
    (reminder) =>
      reminder.status === "open" && reminder.id !== openReminder?.id,
  )) {
    useReminders.getState().update(duplicate.id, { status: "done" });
  }

  if (openReminder) {
    const intervalMatches =
      openReminder.intervals.length === PAYMENT_FOLLOW_UP_INTERVALS.length &&
      PAYMENT_FOLLOW_UP_INTERVALS.every(
        (interval, index) => openReminder.intervals[index] === interval,
      );
    if (
      openReminder.title !== reminderDetails.title ||
      openReminder.dueDate !== dueDate ||
      !intervalMatches
    ) {
      useReminders.getState().update(openReminder.id, reminderDetails);
    }
    return;
  }

  const completedReminder = linkedReminders.find(
    (reminder) => reminder.status === "done",
  );
  if (completedReminder) {
    useReminders.getState().update(completedReminder.id, reminderDetails);
  } else {
    useReminders.getState().add(reminderDetails);
  }
};

export const markFinancePaymentPaid = (
  planId: string,
  dueDate: string,
  paymentDate: string,
) => {
  if (!isDateString(paymentDate)) {
    throw new Error("Enter a valid payment date.");
  }

  const plan = useFinancePaymentPlans
    .getState()
    .items.find((item) => item.id === planId);
  if (!plan) throw new Error(`Payment plan ${planId} does not exist.`);
  if (!isPlanDueDate(plan, dueDate)) {
    throw new Error("This date is not a scheduled payment.");
  }

  const companyProfile = useFinanceCompanyProfile.getState().items[0];
  if (!companyProfile) {
    throw new Error("Finance company profile is missing.");
  }

  const occurrences = useFinancePaymentOccurrences.getState();
  const existingOccurrence = occurrences.items.find(
    (item) => item.planId === planId && item.dueDate === dueDate,
  );
  const occurrence =
    existingOccurrence ?? occurrences.add({ planId, dueDate, paymentDate });
  const entries = useFinanceDailyEntries.getState();
  const existingEntry = entries.items.find(
    (entry) => entry.plannedPaymentOccurrenceId === occurrence.id,
  );
  const entry =
    existingEntry ??
    entries.add({
      date: occurrence.paymentDate,
      type: "payment",
      description: `Planned payment - ${plan.payee} (${plan.category})`,
      amount: plan.amount,
      currency: plan.currency,
      bankProfileId: companyProfile.id,
      ownerId: plan.ownerId,
      plannedPaymentOccurrenceId: occurrence.id,
    } satisfies Omit<FinanceDailyEntry, "id" | "createdAt" | "updatedAt">);

  if (occurrence.cashFlowEntryId !== entry.id) {
    occurrences.update(occurrence.id, {
      paymentDate: entry.date,
      cashFlowEntryId: entry.id,
    });
  }
  syncFinancePaymentReminder(plan, dueDate, true);
  return entry;
};

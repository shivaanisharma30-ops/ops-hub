import { useReminders } from "@/core/reminders/reminderStore";
import {
  PAYMENT_FOLLOW_UP_INTERVALS,
  type Invoice,
} from "@/modules/finance/data";

export const syncInvoicePaymentReminder = (invoice: Invoice) => {
  const link = `/finance/invoices#${invoice.id}`;
  const linkedReminders = useReminders
    .getState()
    .items.filter((reminder) => reminder.link === link);

  if (invoice.status !== "sent") {
    for (const reminder of linkedReminders) {
      if (reminder.status === "open") {
        useReminders.getState().update(reminder.id, { status: "done" });
      }
    }
    return;
  }

  const reminderDetails = {
    title: `Payment due: ${invoice.number} (${invoice.client})`,
    category: "payments",
    dueDate: invoice.dueDate,
    intervals: [...PAYMENT_FOLLOW_UP_INTERVALS],
    ownerId: invoice.ownerId,
    escalateToId: "u-coo",
    module: "finance",
    status: "open" as const,
    priority: "high" as const,
    link,
  };
  const openReminders = linkedReminders.filter(
    (reminder) => reminder.status === "open",
  );
  const openReminder = openReminders[0];

  for (const duplicate of openReminders.slice(1)) {
    useReminders.getState().update(duplicate.id, { status: "done" });
  }

  if (openReminder) {
    const intervalMatches =
      openReminder.intervals.length === PAYMENT_FOLLOW_UP_INTERVALS.length &&
      PAYMENT_FOLLOW_UP_INTERVALS.every(
        (interval, index) => openReminder.intervals[index] === interval,
      );
    if (
      openReminder.dueDate !== invoice.dueDate ||
      openReminder.title !== reminderDetails.title ||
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

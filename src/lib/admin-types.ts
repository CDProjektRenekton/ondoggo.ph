// Shapes shared by admin server actions and the client forms that call them.

export type FormState = {
  error?: string;
  ok?: string;
  /** echo back what was typed so the form keeps it */
  values?: Record<string, string>;
  fields?: Record<string, string>;
  /** recovery codes, shown once */
  codes?: string[];
  /** invite link, shown once */
  link?: string;
};

export const ORDER_STATUSES = ["pending", "paid", "shipped", "completed", "cancelled"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const STATUS_LABEL: Record<OrderStatus, string> = {
  pending: "Awaiting payment",
  paid: "Paid",
  shipped: "Shipped",
  completed: "Completed",
  cancelled: "Cancelled",
};

/** Which status changes are allowed from each status (including one step back to undo a mistake). */
export const NEXT_STATUS: Record<OrderStatus, OrderStatus[]> = {
  pending: ["paid", "cancelled"],
  paid: ["shipped", "cancelled", "pending"],
  shipped: ["completed", "paid"],
  completed: ["shipped"],
  cancelled: ["pending"],
};

/** Statuses that count as a sale. */
export const SOLD: OrderStatus[] = ["paid", "shipped", "completed"];

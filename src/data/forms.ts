import type { FormConfig } from "../lib/forms";

export const PLACEHOLDER = "PLACEHOLDER";

export const forms: { request: FormConfig; meeting: FormConfig; calendarUrl: string } = {
  request: {
    action: `https://docs.google.com/forms/d/e/${PLACEHOLDER}/formResponse`,
    fields: {
      name: `entry.${PLACEHOLDER}_1`,
      contact: `entry.${PLACEHOLDER}_2`,
      topic: `entry.${PLACEHOLDER}_3`,
      message: `entry.${PLACEHOLDER}_4`,
      consent: `entry.${PLACEHOLDER}_5`,
      source: `entry.${PLACEHOLDER}_6`,
    },
  },
  meeting: {
    action: `https://docs.google.com/forms/d/e/${PLACEHOLDER}/formResponse`,
    fields: {
      name: `entry.${PLACEHOLDER}_1`,
      contact: `entry.${PLACEHOLDER}_2`,
      channel: `entry.${PLACEHOLDER}_3`,
      goal: `entry.${PLACEHOLDER}_4`,
      expectation: `entry.${PLACEHOLDER}_5`,
      consent: `entry.${PLACEHOLDER}_6`,
      source: `entry.${PLACEHOLDER}_7`,
    },
  },
  calendarUrl: `https://calendar.app.google/${PLACEHOLDER}`,
};

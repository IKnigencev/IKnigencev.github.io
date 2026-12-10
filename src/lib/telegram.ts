import { contacts } from "../data/contacts";

export function telegramLink(text: string): string {
  return `${contacts.telegramUrl}?text=${encodeURIComponent(text)}`;
}

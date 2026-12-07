export { cn } from "cn";

export type WithElementRef<T, U extends HTMLElement = HTMLElement> = T & { ref?: U | null };

export type { WithoutChildren, WithoutChildrenOrChild } from "bits-ui";

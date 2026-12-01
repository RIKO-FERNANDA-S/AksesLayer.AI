import type { ReactNode } from "react";
import { Icon } from "./Icon";

type PhoneMockupProps = {
  label: string;
  statusIcons: string[];
  children: ReactNode;
};

/** Reusable CSS phone frame. Size is controlled by the --w custom property in CSS. */
export function PhoneMockup({ label, statusIcons, children }: PhoneMockupProps) {
  return (
    <div className="phone" role="img" aria-label={label}>
      <div className="scr">
        <div className="sb">
          <span>09.41</span>
          <span>
            {statusIcons.map((name) => (
              <Icon key={name} name={name} />
            ))}
          </span>
        </div>
        {children}
      </div>
      <div className="gl" />
    </div>
  );
}

import { CheckCircle2, Circle } from "lucide-react";

export function getPasswordChecks(password = "") {
  const value = typeof password === "string" ? password : "";
  return [
    { id: "length", label: "At least 8 characters", met: value.length >= 8 },
    {
      id: "letter",
      label: "Contains at least one letter",
      met: /[A-Za-z]/.test(value),
    },
    {
      id: "number",
      label: "Contains at least one number",
      met: /\d/.test(value),
    },
  ];
}

export function isPasswordValid(password = "") {
  return getPasswordChecks(password).every((check) => check.met);
}

export default function PasswordRequirements({ password = "" }) {
  const checks = getPasswordChecks(password);

  return (
    <ul aria-label="Password requirements" className="mt-2 space-y-1.5">
      {checks.map((check) => {
        const Icon = check.met ? CheckCircle2 : Circle;
        return (
          <li
            key={check.id}
            className={`flex items-center gap-2 text-xs ${
              check.met ? "text-basil" : "text-charcoal/55"
            }`}
          >
            <Icon
              className={`h-3.5 w-3.5 shrink-0 ${
                check.met ? "text-basil" : "text-charcoal/30"
              }`}
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>{check.label}</span>
            <span className="sr-only">
              {check.met ? " (met)" : " (not met)"}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

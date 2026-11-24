import type { CurrentUserResponse } from "@/types";
import { formatPhoneToInternational } from "@/utils/validators";

export type ProfileFields = {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  matricNumber: string;
  department: string;
  university: string;
  businessName: string;
  businessRegistration: string;
  bankName: string;
  bankAccountNumber: string;
  bankAccountName: string;
  bvn: string;
};
export type ProfileKind = "student" | "landlord";

export function profileDefaults(user?: CurrentUserResponse): ProfileFields {
  return {
    fullName: user?.fullName || "",
    email: user?.email || "",
    phone: user?.phone || "",
    password: "",
    matricNumber: user?.student?.matricNumber || "",
    department: user?.student?.department || "",
    university: user?.student?.university || "",
    businessName: user?.landlord?.businessName || "",
    businessRegistration: user?.landlord?.businessRegistration || "",
    bankName: user?.landlord?.bankName || "",
    bankAccountNumber: user?.landlord?.bankAccountNumber || "",
    bankAccountName: user?.landlord?.bankAccountName || "",
    bvn: user?.landlord?.bvn || "",
  };
}

/** Ordinary edits never resend payout credentials or an existing password. */
export function profilePayload(
  values: ProfileFields,
  initial: CurrentUserResponse,
  kind: ProfileKind,
  needsBank: boolean,
  needsPassword: boolean,
  photo?: string,
) {
  const common = {
    fullName: values.fullName.trim(),
    email: (initial.emailVerifiedAt ? initial.email || "" : values.email)
      .trim()
      .toLowerCase(),
    phone: formatPhoneToInternational(values.phone),
    ...(needsPassword ? { password: values.password } : {}),
    ...(photo !== undefined ? { profilePicture: photo } : {}),
  };
  return kind === "student"
    ? {
        ...common,
        matricNumber: values.matricNumber.trim(),
        department: values.department.trim(),
        university: values.university.trim(),
      }
    : {
        ...common,
        businessName: values.businessName.trim(),
        businessRegistration: values.businessRegistration.trim(),
        ...(needsBank
          ? {
              bankName: values.bankName.trim(),
              bankAccountNumber: values.bankAccountNumber.trim(),
              bankAccountName: values.bankAccountName.trim(),
              bvn: values.bvn.trim(),
            }
          : {}),
      };
}

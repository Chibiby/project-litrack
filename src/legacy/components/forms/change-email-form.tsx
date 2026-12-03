"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import {
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormDescription,
  FormMessage,
} from "@/components/ui/form";
import { AppForm, applyFieldErrors, useAppForm, markFormClean } from "@/components/forms/app-form";
import { Label } from "@/components/ui/label";
import { ConfirmAction } from "@/legacy/components/confirm-action";
import { callAction } from "@/lib/ui/call-action";
import {
  changeEmailSchema,
  type ChangeEmailInput,
} from "@/lib/validators/auth.schema";
import { changeEmailAction } from "@/lib/actions/auth";
import { toFormData } from "@/lib/forms/to-form-data";
import { isSyntheticEmail } from "@/lib/auth/synthetic-email";
import { cn } from "@/lib/utils";
import { DryRunNotice } from "@/components/test-lab/dry-run-notice";
import { DryRunPreviewDialog } from "@/components/test-lab/dry-run-preview-dialog";

type Props = {
  currentEmail: string;
  isSynthetic?: boolean;
  /** Extra card classes, e.g. the teacher Settings v2 radius. */
  className?: string;
  /** Test Lab dry-run session (`readTestLabSession`) — UI only, the server decides writes. */
  dryRun?: boolean;
};

export function ChangeEmailForm({ currentEmail, isSynthetic, className, dryRun = false }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewEmail, setPreviewEmail] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [pendingValues, setPendingValues] = useState<ChangeEmailInput | null>(null);
  const synthetic = isSynthetic ?? isSyntheticEmail(currentEmail);

  const form = useAppForm<ChangeEmailInput>({
    schema: changeEmailSchema,
    defaultValues: {
      newEmail: "",
      confirmEmail: "",
      currentPassword: "",
    },
  });

  function submit(values: ChangeEmailInput) {
    startTransition(async () => {
      const res = await callAction(() => changeEmailAction(toFormData(values)));
      if (res && !res.ok) {
        if (!applyFieldErrors(form, res)) setFormError(res.error);
        return;
      }
      markFormClean(form, {
        newEmail: "",
        confirmEmail: "",
        currentPassword: "",
      });
      if (res?.data?.dryRun) {
        setPreviewEmail(res.data.preview.newEmail);
        setPreviewOpen(true);
        return;
      }
      toast.success("Email updated");
      router.refresh();
    });
  }

  return (
    <Card className={cn("rounded-lg border border-border/80 shadow-sm", className)}>
      <CardContent className="space-y-4 pt-6">
        <h2 className="text-lg font-semibold">Change email</h2>
        <div className="space-y-1.5">
          <Label htmlFor="current-email">Current email</Label>
          <Input id="current-email" value={currentEmail} readOnly disabled className="bg-muted" />
          {synthetic ? (
            <p className="text-sm text-muted-foreground">
              This is your login identity. Changing it updates how you authenticate.
              School Heads still sign in with school + password; teachers and admins
              use the new email on login.
            </p>
          ) : null}
        </div>
        <AppForm
          form={form}
          className="space-y-4"
          onSubmit={(values) => {
            setFormError(null);
            setPendingValues(values);
          }}
        >
          {dryRun ? <DryRunNotice /> : null}
          <FormField
            control={form.control}
            name="newEmail"
            render={({ field }) => (
              <FormItem>
                <FormLabel required>New email</FormLabel>
                <FormControl>
                  <Input
                    type="email"
                    autoComplete="email"
                    disabled={pending}
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="confirmEmail"
            render={({ field }) => (
              <FormItem>
                <FormLabel required>Confirm new email</FormLabel>
                <FormControl>
                  <Input
                    type="email"
                    autoComplete="email"
                    disabled={pending}
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="currentPassword"
            render={({ field }) => (
              <FormItem>
                <FormLabel required>Current password</FormLabel>
                <FormControl>
                  <PasswordInput
                    autoComplete="current-password"
                    disabled={pending}
                    {...field}
                  />
                </FormControl>
                <FormDescription>
                  Confirm your password to change your email.
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          {formError ? (
            <p role="alert" className="text-sm font-medium text-destructive">
              {formError}
            </p>
          ) : null}
          <Button
            type="submit"
            className="w-full"
            loading={pending}
            loadingText="Changing…"
          >
            Change email
          </Button>
        </AppForm>
      </CardContent>
      <ConfirmAction
        open={pendingValues !== null}
        onOpenChange={(next) => {
          if (!next) setPendingValues(null);
        }}
        title="Change your email?"
        description={`${currentEmail} → ${pendingValues?.newEmail ?? ""}. You'll sign in with ${pendingValues?.newEmail ?? "the new address"} from now on. No confirmation email is sent.`}
        confirmLabel="Change email"
        variant="default"
        onConfirm={() => {
          if (pendingValues) submit(pendingValues);
        }}
      />
      <DryRunPreviewDialog
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        description="Nothing was saved. This is only a check."
        rows={[["New email", previewEmail]]}
      />
    </Card>
  );
}

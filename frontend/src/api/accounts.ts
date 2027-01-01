import {
  type QueryClient,
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import * as allauth from "./allauth";
import { type AvatarCrop, uploadAvatar } from "./avatar";
import { dropCareInQueue } from "./careQueue";
import { sendKeptCare } from "./keptCare";
import { api, EARLY_FRESHNESS_MS, unwrap } from "./client";
import { deleteSavedCache } from "./savedCache";
import type { components } from "./schema";

export type Me = components["schemas"]["MeOut"];
export type MeUpdate = components["schemas"]["MeUpdate"];
export type Role = components["schemas"]["Role"];
export type Member = components["schemas"]["MemberOut"];
export type InvitationCreated = components["schemas"]["InvitationCreatedOut"];
export type SetupInput = components["schemas"]["SetupIn"];
export type HouseholdUpdate = components["schemas"]["HouseholdUpdate"];

const keys = {
  me: ["me"] as const,
  setup: ["setup"] as const,
  members: ["household", "members"] as const,
  invitations: ["household", "invitations"] as const,
  invitation: (token: string) => ["invitation", token] as const,
};

// --- Who is signed in -------------------------------------------------------------------------

const meQuery = queryOptions({
  queryKey: keys.me,
  queryFn: async (): Promise<Me | null> => {
    const result = await api.GET("/api/v1/me");
    if (result.response.status === 401) {
      return null;
    }
    return unwrap(result);
  },
  staleTime: EARLY_FRESHNESS_MS,
});

/** The signed-in user, or `null` when nobody is signed in. */
export function useMe() {
  return useQuery(meQuery);
}

/**
 * Start asking who is signed in, unless that's already known: called as navigation starts, so
 * the answer doesn't wait for the setup check before it. Resolves to who it is, or `null` for
 * nobody (or when the request failed: useMe asks again and shows the error).
 */
export function startMe(queryClient: QueryClient): Promise<Me | null> {
  return queryClient.query({ ...meQuery, staleTime: "static" }).catch(() => null);
}

export function useSetupStatus() {
  return useQuery({
    queryKey: keys.setup,
    queryFn: async () => unwrap(await api.GET("/api/v1/setup")),
  });
}

/** Cached data that doesn't depend on who is signed in. */
const SHARED_QUERY_KEYS = new Set<unknown>([keys.setup[0], "invitation", "password-reset"]);

/**
 * After signing in or out, everything cached belongs to the previous person, so start over.
 * Shared data is kept: refetching it would briefly show loading screens, and an invitation
 * that was just accepted can't be fetched again (it's used up), nor a link to reset a password.
 */
function useResetCache() {
  const queryClient = useQueryClient();
  return ({ signingOut = false } = {}) => {
    signedOut = signingOut;
    return queryClient.resetQueries({
      predicate: (query) => !SHARED_QUERY_KEYS.has(query.queryKey[0]),
    });
  };
}

let signedOut = false;

/** Whether the person signed out, rather than their session ending (e.g. it expired). Kept
 * until they sign in again, as pages can still see the signed-out session after leaving. */
export function hasSignedOut() {
  return signedOut;
}

export function useSetup() {
  const queryClient = useQueryClient();
  const resetCache = useResetCache();
  return useMutation({
    mutationFn: async (body: SetupInput) => unwrap(await api.POST("/api/v1/setup", { body })),
    onSuccess: async () => {
      queryClient.setQueryData(keys.setup, { needs_setup: false });
      await resetCache();
    },
  });
}

export function useSignIn() {
  const resetCache = useResetCache();
  return useMutation({
    mutationFn: ({ email, password }: { email: string; password: string }) =>
      allauth.signIn(email, password),
    onSuccess: () => resetCache(),
  });
}

/** Sign out. `leave` runs before the signed-in data is cleared: navigate away there, so the
 * page doesn't first see a signed-out person and remember itself as where to come back to. */
export function useSignOut(leave: () => unknown) {
  const queryClient = useQueryClient();
  const resetCache = useResetCache();
  return useMutation({
    mutationFn: allauth.signOut,
    // Care kept on this phone stays, for this person only (keptCare.ts): it's sent when they
    // sign in again. It stops being sent first: the sign-out's own answer would otherwise say
    // Sunfleck can be reached, and send it as they sign out.
    onMutate: () => {
      dropCareInQueue(queryClient);
    },
    onError: () => {
      sendKeptCare(queryClient);
    },
    onSuccess: async () => {
      await leave();
      await resetCache({ signingOut: true });
      await deleteSavedCache();
    },
  });
}

export function useRequestPasswordReset() {
  return useMutation({ mutationFn: (email: string) => allauth.requestPasswordReset(email) });
}

/** Whether a reset link still works, before asking for a new password. */
export function usePasswordResetCheck(key: string) {
  return useQuery({
    queryKey: ["password-reset", key],
    queryFn: async () => {
      await allauth.checkPasswordReset(key);
      return true;
    },
    retry: false,
    // Once: it's used up by the new password.
    staleTime: Infinity,
  });
}

export function useResetPassword() {
  const resetCache = useResetCache();
  return useMutation({
    mutationFn: ({ key, password }: { key: string; password: string }) =>
      allauth.resetPassword(key, password),
    onSuccess: () => resetCache(),
  });
}

export function useChangePassword() {
  return useMutation({
    mutationFn: ({ current, next }: { current: string; next: string }) =>
      allauth.changePassword(current, next),
  });
}

export function useUpdateMe() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: MeUpdate) => unwrap(await api.PATCH("/api/v1/me", { body })),
    onSuccess: (me) => {
      queryClient.setQueryData(keys.me, me);
    },
  });
}

export function useSetAvatar() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ file, filename, crop }: { file: Blob; filename: string; crop?: AvatarCrop }) =>
      uploadAvatar(file, filename, crop ?? null),
    onSuccess: (me) => updatedPicture(queryClient, me),
  });
}

/** Frame the profile picture again, from the photo it was cut from; null: its middle. */
export function useCropAvatar() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (crop: AvatarCrop | null) =>
      unwrap(await api.PUT("/api/v1/me/avatar/crop", { body: { crop } })),
    onSuccess: (me) => updatedPicture(queryClient, me),
  });
}

export function useRemoveAvatar() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => unwrap(await api.DELETE("/api/v1/me/avatar")),
    onSuccess: (me) => updatedPicture(queryClient, me),
  });
}

function updatedPicture(queryClient: QueryClient, me: Me) {
  queryClient.setQueryData(keys.me, me);
  // Other places that show it: the household's members, and who logged care.
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: keys.members }),
    queryClient.invalidateQueries({ queryKey: ["plants"] }),
  ]);
}

// --- Household --------------------------------------------------------------------------------

/** Rename the household, or turn its areas (Garden, Collection) on or off. */
export function useUpdateHousehold() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: HouseholdUpdate) =>
      unwrap(await api.PATCH("/api/v1/household", { body })),
    onSuccess: (household) => {
      // At once, so a switch doesn't flip back while `me` is fetched again.
      queryClient.setQueryData<Me | null>(keys.me, (me) => me && { ...me, household });
      // The plants' too: whether amounts of water are learned changes what's suggested.
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: keys.me }),
        queryClient.invalidateQueries({ queryKey: ["plants"] }),
      ]);
    },
  });
}

export function useMembers() {
  return useQuery({
    queryKey: keys.members,
    queryFn: async () => unwrap(await api.GET("/api/v1/household/members")),
  });
}

export function useChangeRole() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ memberId, role }: { memberId: number; role: Role }) =>
      unwrap(
        await api.PATCH("/api/v1/household/members/{member_id}", {
          params: { path: { member_id: memberId } },
          body: { role },
        }),
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["household"] }),
  });
}

export function useRemoveMember() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (memberId: number) => {
      unwrap(
        await api.DELETE("/api/v1/household/members/{member_id}", {
          params: { path: { member_id: memberId } },
        }),
      );
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["household"] }),
  });
}

export function useCreatePasswordResetLink() {
  return useMutation({
    mutationFn: async (memberId: number) =>
      unwrap(
        await api.POST("/api/v1/household/members/{member_id}/password-reset-link", {
          params: { path: { member_id: memberId } },
        }),
      ).url,
  });
}

// --- Invitations ------------------------------------------------------------------------------

export function useInvitations(enabled: boolean) {
  return useQuery({
    queryKey: keys.invitations,
    queryFn: async () => unwrap(await api.GET("/api/v1/household/invitations")),
    enabled,
  });
}

export function useCreateInvitation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: { email: string; role: Role }) =>
      unwrap(await api.POST("/api/v1/household/invitations", { body })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.invitations }),
  });
}

export function useRevokeInvitation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (invitationId: number) => {
      unwrap(
        await api.DELETE("/api/v1/household/invitations/{invitation_id}", {
          params: { path: { invitation_id: invitationId } },
        }),
      );
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.invitations }),
  });
}

export function useInvitationPreview(token: string) {
  return useQuery({
    queryKey: keys.invitation(token),
    queryFn: async () =>
      unwrap(await api.GET("/api/v1/invitations/{token}", { params: { path: { token } } })),
    retry: false,
    // Fetch it once: after it's accepted, fetching again would fail.
    staleTime: Infinity,
  });
}

export function useAcceptInvitation(token: string) {
  const resetCache = useResetCache();
  return useMutation({
    mutationFn: async (body: { display_name: string; password: string }) =>
      unwrap(
        await api.POST("/api/v1/invitations/{token}/accept", {
          params: { path: { token } },
          body,
        }),
      ),
    onSuccess: () => resetCache(),
  });
}

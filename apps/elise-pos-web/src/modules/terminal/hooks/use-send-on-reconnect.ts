import { onlineManager, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { useEffect, useEffectEvent } from "react";

// -----
// Starts a new send when the connection returns. `refetchOnReconnect` would join
// a send that is still ending from before, and the queue would wait for the next
// interval. The send lock puts the new one behind the old one.
// -----
export function useSendOnReconnect(queryKey: QueryKey) {
  const queryClient = useQueryClient();
  const send = useEffectEvent(async () => {
    await queryClient.cancelQueries({ queryKey });
    await queryClient.refetchQueries({ queryKey });
  });
  useEffect(
    () =>
      onlineManager.subscribe((online) => {
        if (online) void send();
      }),
    [],
  );
}

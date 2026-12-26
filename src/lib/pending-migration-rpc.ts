/**
 * Local typing for RPCs declared by repository migrations that are not yet in
 * the generated Cloud schema types. Remove this adapter after those types are
 * regenerated from a schema containing the functions.
 */
type PendingRpcQuery<T> = PromiseLike<{ data: T | null; error: unknown }> & {
  abortSignal(signal: AbortSignal): PendingRpcQuery<T>;
};

type PendingRpcInvoker = <T>(
  functionName: string,
  args: Record<string, unknown>,
) => PendingRpcQuery<T>;

export function pendingMigrationRpc(client: { rpc: unknown }): PendingRpcInvoker {
  return (client.rpc as PendingRpcInvoker).bind(client) as PendingRpcInvoker;
}

import { Skeleton } from "@/components/ui/skeleton";

export default function RootLoading(): React.JSX.Element {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-6xl flex-col gap-4 p-6" aria-busy="true">
      <Skeleton className="h-7 w-48" />
      <Skeleton className="h-4 w-80" />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-28 w-full" />
      </div>
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

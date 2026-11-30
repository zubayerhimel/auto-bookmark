import { cn } from "cn"
import { Diamond } from "@/components/loading-ui/diamond"

function Spinner({ className, ...props }: React.ComponentProps<"svg">) {
  return <Diamond data-slot="spinner" className={cn("size-4", className)} {...props} />
}

export { Spinner }

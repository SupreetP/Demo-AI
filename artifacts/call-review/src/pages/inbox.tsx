import React, { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
import { 
  useListCalls, 
  useGetCallStats, 
  useSeedCalls, 
  getListCallsQueryKey,
  getGetCallStatsQueryKey,
  ListCallsFilter
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { Loader2, Database, AlertCircle, CheckCircle2, Clock, Inbox as InboxIcon } from "lucide-react";
import { formatOutcome, formatReviewStatus, getOutcomeColor, getReviewStatusColor } from "@/lib/formatters";

export default function Inbox() {
  const [filter, setFilter] = useState<ListCallsFilter>("needs_review");
  const queryClient = useQueryClient();
  
  const { data: stats, isLoading: statsLoading } = useGetCallStats();
  const { data: calls, isLoading: callsLoading } = useListCalls({ filter: filter === "all" ? undefined : filter });
  const seedMutation = useSeedCalls();

  const handleSeed = () => {
    seedMutation.mutate(undefined, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListCallsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetCallStatsQueryKey() });
      }
    });
  };

  return (
    <div className="container mx-auto p-6 max-w-6xl flex flex-col gap-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Review Queue</h1>
          <p className="text-muted-foreground">Review and correct AI-classified call outcomes.</p>
        </div>
        <Button 
          variant="outline" 
          size="sm" 
          onClick={handleSeed}
          disabled={seedMutation.isPending}
        >
          {seedMutation.isPending ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Database className="mr-2 h-4 w-4" />
          )}
          Load Sample Dataset
        </Button>
      </div>

      {statsLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          {Array(4).fill(0).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
      ) : stats ? (
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-2 pt-4 px-4">
              <CardDescription className="font-medium text-xs uppercase tracking-wider">TOTAL CALLS</CardDescription>
            </CardHeader>
            <CardContent className="px-4 pb-4">
              <div className="text-3xl font-bold">{stats.total}</div>
            </CardContent>
          </Card>
          <Card className="border-blue-200 dark:border-blue-900 bg-blue-50/50 dark:bg-blue-900/10">
            <CardHeader className="pb-2 pt-4 px-4">
              <CardDescription className="font-medium text-xs uppercase tracking-wider text-blue-700 dark:text-blue-400">NEEDS REVIEW</CardDescription>
            </CardHeader>
            <CardContent className="px-4 pb-4 flex items-center justify-between">
              <div className="text-3xl font-bold text-blue-700 dark:text-blue-400">{stats.needsReview}</div>
              <AlertCircle className="h-5 w-5 text-blue-500 opacity-50" />
            </CardContent>
          </Card>
          <Card className="border-emerald-200 dark:border-emerald-900 bg-emerald-50/50 dark:bg-emerald-900/10">
            <CardHeader className="pb-2 pt-4 px-4">
              <CardDescription className="font-medium text-xs uppercase tracking-wider text-emerald-700 dark:text-emerald-400">AUTO HANDLED</CardDescription>
            </CardHeader>
            <CardContent className="px-4 pb-4 flex items-center justify-between">
              <div className="text-3xl font-bold text-emerald-700 dark:text-emerald-400">{stats.autoHandled}</div>
              <CheckCircle2 className="h-5 w-5 text-emerald-500 opacity-50" />
            </CardContent>
          </Card>
          <Card className="border-purple-200 dark:border-purple-900 bg-purple-50/50 dark:bg-purple-900/10">
            <CardHeader className="pb-2 pt-4 px-4">
              <CardDescription className="font-medium text-xs uppercase tracking-wider text-purple-700 dark:text-purple-400">REVIEWED</CardDescription>
            </CardHeader>
            <CardContent className="px-4 pb-4 flex items-center justify-between">
              <div className="text-3xl font-bold text-purple-700 dark:text-purple-400">{stats.reviewed}</div>
              <CheckCircle2 className="h-5 w-5 text-purple-500 opacity-50" />
            </CardContent>
          </Card>
        </div>
      ) : null}

      <Tabs value={filter} onValueChange={(v) => setFilter(v as ListCallsFilter)} className="w-full">
        <TabsList>
          <TabsTrigger value="needs_review">Needs Review</TabsTrigger>
          <TabsTrigger value="all">All Calls</TabsTrigger>
          <TabsTrigger value="auto_handled">Auto Handled</TabsTrigger>
          <TabsTrigger value="reviewed">Reviewed</TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="flex flex-col gap-3">
        {callsLoading ? (
          Array(5).fill(0).map((_, i) => <Skeleton key={i} className="h-24 w-full rounded-xl" />)
        ) : calls && calls.length > 0 ? (
          calls.map((call) => (
            <Link key={call.id} href={`/calls/${call.id}`} className="group block focus:outline-none">
              <Card className="transition-colors hover:border-primary/50 group-focus:border-primary group-focus:ring-1 group-focus:ring-primary">
                <CardContent className="p-4 flex gap-4 items-center">
                  <div className="flex flex-col items-center justify-center w-16 gap-1">
                    <div className="relative w-12 h-12 flex items-center justify-center">
                      <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36" xmlns="http://www.w3.org/2000/svg">
                        <circle cx="18" cy="18" r="16" fill="none" className="stroke-muted" strokeWidth="3" />
                        <circle cx="18" cy="18" r="16" fill="none" className={call.confidence < 0.6 ? "stroke-destructive" : "stroke-primary"} strokeWidth="3" strokeDasharray="100" strokeDashoffset={100 - (call.confidence * 100)} strokeLinecap="round" />
                      </svg>
                      <div className="absolute inset-0 flex items-center justify-center">
                        <span className="text-[10px] font-bold">{(call.confidence * 100).toFixed(0)}%</span>
                      </div>
                    </div>
                    <span className="text-[10px] text-muted-foreground font-medium uppercase">Conf</span>
                  </div>
                  
                  <div className="flex-1 min-w-0 flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold truncate">{call.goal}</span>
                        <span className="text-xs text-muted-foreground font-mono bg-muted px-1.5 py-0.5 rounded">{call.id.slice(0, 8)}</span>
                      </div>
                      <Badge variant="secondary" className={`whitespace-nowrap ${getReviewStatusColor(call.reviewStatus)}`}>
                        {formatReviewStatus(call.reviewStatus)}
                      </Badge>
                    </div>
                    
                    <div className="flex items-center gap-2 mt-1">
                      <Badge variant="outline" className={`font-normal ${getOutcomeColor(call.systemOutcome)}`}>
                        {formatOutcome(call.systemOutcome)}
                      </Badge>
                      {call.finalOutcome && call.finalOutcome !== call.systemOutcome && (
                        <>
                          <span className="text-muted-foreground text-xs">→</span>
                          <Badge variant="outline" className={`font-normal ${getOutcomeColor(call.finalOutcome)}`}>
                            {formatOutcome(call.finalOutcome)}
                          </Badge>
                        </>
                      )}
                      <span className="text-xs text-muted-foreground flex items-center gap-1 ml-2">
                        <Clock className="h-3 w-3" />
                        {Math.floor(call.durationSeconds / 60)}m {call.durationSeconds % 60}s
                      </span>
                    </div>
                    
                    <p className="text-sm text-muted-foreground truncate mt-1 border-l-2 pl-2 italic">
                      "{call.transcript.substring(0, 120)}..."
                    </p>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))
        ) : (
          <div className="flex flex-col items-center justify-center py-24 text-center border rounded-xl border-dashed bg-muted/30">
            <div className="bg-background p-4 rounded-full shadow-sm mb-4">
              <InboxIcon className="h-8 w-8 text-muted-foreground" />
            </div>
            <h3 className="text-lg font-semibold">No calls found</h3>
            <p className="text-muted-foreground max-w-sm mt-2 mb-6">
              There are no calls matching your current filter. You can load a sample dataset to test the review console.
            </p>
            <Button onClick={handleSeed} disabled={seedMutation.isPending}>
              {seedMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Database className="mr-2 h-4 w-4" />}
              Load Sample Dataset
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

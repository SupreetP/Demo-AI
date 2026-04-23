import React, { useState, useEffect } from "react";
import { useParams, Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { 
  useGetCall, 
  useReviewCall, 
  useReclassifyCall,
  getGetCallQueryKey,
  Outcome
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { ChevronLeft, Check, RefreshCw, MessageSquare, BrainCircuit, Activity, Clock } from "lucide-react";
import { formatOutcome, formatReviewStatus, getOutcomeColor, getReviewStatusColor } from "@/lib/formatters";

export default function CallDetail() {
  const params = useParams<{ id: string }>();
  const id = params.id as string;
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const { data: call, isLoading } = useGetCall(id);
  const reviewMutation = useReviewCall();
  const reclassifyMutation = useReclassifyCall();

  const [selectedOutcome, setSelectedOutcome] = useState<Outcome | "">("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (call) {
      setSelectedOutcome(call.finalOutcome || call.systemOutcome);
      setNotes(call.reviewNotes || "");
    }
  }, [call]);

  if (isLoading) {
    return (
      <div className="container mx-auto p-6 max-w-5xl">
        <div className="flex gap-4 mb-6">
          <Skeleton className="h-10 w-24" />
          <Skeleton className="h-10 w-64" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-2 flex flex-col gap-6">
            <Skeleton className="h-[400px] w-full" />
          </div>
          <div className="flex flex-col gap-6">
            <Skeleton className="h-[300px] w-full" />
            <Skeleton className="h-[200px] w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (!call) {
    return <div className="p-6 text-center text-muted-foreground">Call not found</div>;
  }

  const handleReview = (outcomeOverride?: Outcome) => {
    const outcomeToSubmit = outcomeOverride || (selectedOutcome as Outcome);
    if (!outcomeToSubmit) return;
    
    reviewMutation.mutate(
      { id, data: { finalOutcome: outcomeToSubmit, notes } },
      {
        onSuccess: () => {
          toast({ title: "Review submitted successfully" });
          queryClient.invalidateQueries({ queryKey: getGetCallQueryKey(id) });
        },
        onError: () => {
          toast({ title: "Failed to submit review", variant: "destructive" });
        }
      }
    );
  };

  const handleReclassify = () => {
    reclassifyMutation.mutate(
      { id },
      {
        onSuccess: () => {
          toast({ title: "Call reclassified successfully" });
          queryClient.invalidateQueries({ queryKey: getGetCallQueryKey(id) });
        },
        onError: () => {
          toast({ title: "Failed to reclassify call", variant: "destructive" });
        }
      }
    );
  };

  return (
    <div className="container mx-auto p-6 max-w-6xl">
      <div className="flex items-center gap-4 mb-6">
        <Link href="/">
          <Button variant="outline" size="icon">
            <ChevronLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight">{call.goal}</h1>
            <Badge className={getReviewStatusColor(call.reviewStatus)}>
              {formatReviewStatus(call.reviewStatus)}
            </Badge>
          </div>
          <div className="flex items-center gap-3 text-sm text-muted-foreground mt-1">
            <span className="font-mono">{call.id}</span>
            <span>•</span>
            <span className="flex items-center gap-1"><Clock className="h-3 w-3" /> {Math.floor(call.durationSeconds / 60)}m {call.durationSeconds % 60}s</span>
            <span>•</span>
            <span>{new Date(call.createdAt).toLocaleString()}</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 flex flex-col gap-6">
          <Card className="flex-1 flex flex-col h-full">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <MessageSquare className="h-5 w-5 text-muted-foreground" />
                Transcript
              </CardTitle>
            </CardHeader>
            <CardContent className="flex-1 min-h-[400px]">
              <div className="bg-muted/30 p-6 rounded-md font-mono text-sm leading-relaxed whitespace-pre-wrap h-full overflow-auto max-h-[600px] border border-border/50">
                {call.transcript}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="flex flex-col gap-6">
          <Card className="border-primary/20 shadow-sm">
            <CardHeader className="bg-primary/5 pb-4 border-b border-primary/10">
              <CardTitle className="flex items-center gap-2 text-lg">
                <BrainCircuit className="h-5 w-5 text-primary" />
                AI Classification
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-6 flex flex-col gap-6">
              <div className="flex flex-col gap-2">
                <Label className="text-xs text-muted-foreground uppercase tracking-wider">System Outcome</Label>
                <div className="flex items-center justify-between">
                  <Badge variant="outline" className={`text-sm px-3 py-1 ${getOutcomeColor(call.systemOutcome)}`}>
                    {formatOutcome(call.systemOutcome)}
                  </Badge>
                  
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground font-medium uppercase">Confidence</span>
                    <div className="flex items-center gap-1.5">
                      <span className={`font-mono font-bold text-sm ${call.confidence < 0.6 ? "text-destructive" : "text-primary"}`}>
                        {(call.confidence * 100).toFixed(1)}%
                      </span>
                      <div className="w-16 h-2 bg-muted rounded-full overflow-hidden">
                        <div 
                          className={`h-full ${call.confidence < 0.6 ? "bg-destructive" : "bg-primary"}`} 
                          style={{ width: `${call.confidence * 100}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {call.secondaryOutcomes.length > 0 && (
                <div className="flex flex-col gap-2">
                  <Label className="text-xs text-muted-foreground uppercase tracking-wider">Secondary Matches</Label>
                  <div className="flex flex-wrap gap-2">
                    {call.secondaryOutcomes.map(o => (
                      <Badge key={o} variant="secondary" className="font-normal text-xs">{formatOutcome(o)}</Badge>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-col gap-2">
                <Label className="text-xs text-muted-foreground uppercase tracking-wider">Reasoning</Label>
                <p className="text-sm leading-relaxed text-muted-foreground bg-muted/40 p-3 rounded border border-border/50">
                  {call.reasoning}
                </p>
              </div>
            </CardContent>
            <CardFooter className="bg-muted/20 border-t pt-4 pb-4">
              <Button 
                variant="outline" 
                className="w-full" 
                onClick={handleReclassify}
                disabled={reclassifyMutation.isPending}
              >
                {reclassifyMutation.isPending ? <RefreshCw className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
                Re-run AI Classification
              </Button>
            </CardFooter>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Activity className="h-5 w-5 text-muted-foreground" />
                Review Action
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <Label>Final Outcome</Label>
                <Select value={selectedOutcome} onValueChange={(v) => setSelectedOutcome(v as Outcome)}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select outcome..." />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.keys(Outcome).map((key) => (
                      <SelectItem key={key} value={key}>
                        {formatOutcome(key as Outcome)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              <div className="flex flex-col gap-2">
                <Label>Review Notes</Label>
                <Textarea 
                  placeholder="Optional context about this review..." 
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={3}
                  className="resize-none"
                />
              </div>

              {call.reviewedAt && (
                <div className="text-xs text-muted-foreground flex items-center gap-1.5 mt-2 bg-muted/50 p-2 rounded">
                  <Check className="h-3.5 w-3.5 text-purple-500" />
                  Reviewed at {new Date(call.reviewedAt).toLocaleString()}
                </div>
              )}
            </CardContent>
            <CardFooter className="flex flex-col gap-2 pb-4">
              {selectedOutcome === call.systemOutcome ? (
                <Button 
                  className="w-full" 
                  onClick={() => handleReview()}
                  disabled={reviewMutation.isPending}
                >
                  {reviewMutation.isPending ? <RefreshCw className="mr-2 h-4 w-4 animate-spin" /> : <Check className="mr-2 h-4 w-4" />}
                  Accept System Outcome
                </Button>
              ) : (
                <Button 
                  className="w-full" 
                  onClick={() => handleReview()}
                  disabled={reviewMutation.isPending || !selectedOutcome}
                >
                  {reviewMutation.isPending ? <RefreshCw className="mr-2 h-4 w-4 animate-spin" /> : <Check className="mr-2 h-4 w-4" />}
                  Submit Correction
                </Button>
              )}
            </CardFooter>
          </Card>
        </div>
      </div>
    </div>
  );
}

const TIMER_TURNS = 5;

export async function flush(): Promise<void> {
  for (let turn = 0; turn < TIMER_TURNS; turn++) await new Promise((resolve) => setTimeout(resolve, 0));
}

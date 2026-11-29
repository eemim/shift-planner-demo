// A tiny integer program used to prove the solver pipeline works end to end
// (WebAssembly loading, Web Worker, result parsing) before the real planning model exists.
// Optimum: x = 3, y = 1, objective 11.
export const toyMilpModel = `Maximize
 obj: 3 x + 2 y
Subject To
 c1: x + y <= 4
 c2: x + 3 y <= 6
Bounds
 0 <= x <= 3
 y >= 0
General
 x y
End
`;

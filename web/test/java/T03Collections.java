import java.util.*;

public class T03Collections {
    public static void main(String[] args) {
        // ---------------- ArrayList
        List<Integer> list = new ArrayList<>();
        for (int i = 0; i < 10; i++) list.add(i * 3 % 7);
        System.out.println(list + " " + list.size() + " " + list.get(3) + " " + list.indexOf(6) + " " + list.lastIndexOf(6) + " " + list.contains(5));
        list.remove(2);
        list.remove(Integer.valueOf(6));
        list.add(0, 99);
        list.set(1, -1);
        System.out.println(list);
        Collections.sort(list);
        System.out.println(list + " max=" + Collections.max(list) + " min=" + Collections.min(list) + " freq=" + Collections.frequency(list, 4));
        list.sort(Collections.reverseOrder());
        System.out.println(list);
        list.sort(null);
        System.out.println(list + " bs=" + Collections.binarySearch(list, 4) + " bs2=" + Collections.binarySearch(list, 5));
        Collections.reverse(list);
        Collections.swap(list, 0, list.size() - 1);
        System.out.println(list);
        List<Integer> sub = list.subList(2, 5);
        System.out.println(sub + " " + sub.size());
        sub.set(0, 1000);
        sub.add(7);
        System.out.println(list + " " + sub);
        list.subList(0, 3).clear();
        System.out.println(list);
        list.removeIf(x -> x % 2 == 0);
        System.out.println(list);
        list.replaceAll(x -> x * 10);
        System.out.println(list + " " + list.equals(Arrays.asList(30, 10, 10, 990, 30)) + " " + list.hashCode());
        Iterator<Integer> it = list.iterator();
        while (it.hasNext()) if (it.next() == 10) it.remove();
        System.out.println(list);
        ListIterator<Integer> li = list.listIterator();
        while (li.hasNext()) { int v = li.next(); if (v > 100) li.set(-v); else li.add(v + 1); }
        System.out.println(list);
        List<String> words = new ArrayList<>(List.of("pear", "fig", "apple", "kiwi", "banana"));
        words.sort(Comparator.comparing(String::length).thenComparing(Comparator.reverseOrder()));
        System.out.println(words);
        words.sort((x, y) -> y.compareTo(x));
        System.out.println(words + " " + String.join(",", words));
        Object[] arr = words.toArray();
        String[] sarr = words.toArray(new String[0]);
        System.out.println(arr.length + " " + sarr[0] + " " + Arrays.toString(sarr));
        List<int[]> pairs = new ArrayList<>();
        pairs.add(new int[]{3, 1}); pairs.add(new int[]{1, 2}); pairs.add(new int[]{3, 0}); pairs.add(new int[]{1, 1});
        pairs.sort((p, q) -> p[0] != q[0] ? p[0] - q[0] : q[1] - p[1]);
        StringBuilder sb = new StringBuilder();
        for (int[] p : pairs) sb.append(Arrays.toString(p));
        System.out.println(sb);
        // ---------------- LinkedList / ArrayDeque / Stack
        LinkedList<Integer> ll = new LinkedList<>();
        ll.add(1); ll.addFirst(0); ll.addLast(2); ll.push(-1); ll.offer(3); ll.add(2, 42);
        System.out.println(ll + " " + ll.peek() + " " + ll.peekLast() + " " + ll.getFirst() + " " + ll.get(2) + " " + ll.indexOf(42));
        System.out.println(ll.pop() + " " + ll.poll() + " " + ll.pollLast() + " " + ll.removeLast() + " " + ll);
        ll.remove(Integer.valueOf(42));
        ll.remove(0);
        System.out.println(ll + " " + ll.size() + " " + ll.isEmpty());
        Deque<Integer> dq = new ArrayDeque<>();
        for (int i = 0; i < 20; i++) { if (i % 3 == 0) dq.offerFirst(i); else dq.offerLast(i); }
        System.out.println(dq + " " + dq.size() + " " + dq.peekFirst() + " " + dq.peekLast());
        Iterator<Integer> desc = dq.descendingIterator();
        StringBuilder ds = new StringBuilder();
        while (desc.hasNext()) ds.append(desc.next()).append(' ');
        System.out.println(ds.toString().trim());
        while (dq.size() > 5) { dq.pollFirst(); dq.pollLast(); }
        System.out.println(dq + " " + dq.contains(10) + " " + dq.removeFirstOccurrence(10) + " " + dq);
        Deque<Character> stack = new ArrayDeque<>();
        for (char ch : "({[]})".toCharArray()) { if ("({[".indexOf(ch) >= 0) stack.push(ch); else stack.pop(); }
        System.out.println(stack.isEmpty());
        Stack<Integer> st = new Stack<>();
        st.push(1); st.push(2); st.push(3);
        System.out.println(st + " " + st.peek() + " " + st.pop() + " " + st.search(1) + " " + st.empty() + " " + st.get(0) + " " + st.size());
        Queue<int[]> q = new LinkedList<>();
        q.offer(new int[]{0, 0});
        int bfs = 0;
        boolean[][] seen = new boolean[4][4];
        seen[0][0] = true;
        int[][] dirs = {{1, 0}, {0, 1}, {-1, 0}, {0, -1}};
        while (!q.isEmpty()) {
            int[] cur = q.poll();
            bfs++;
            for (int[] d : dirs) {
                int r = cur[0] + d[0], c = cur[1] + d[1];
                if (r < 0 || c < 0 || r >= 4 || c >= 4 || seen[r][c]) continue;
                seen[r][c] = true;
                q.add(new int[]{r, c});
            }
        }
        System.out.println("bfs " + bfs);
        // ---------------- PriorityQueue (iteration order = heap array)
        PriorityQueue<Integer> pq = new PriorityQueue<>();
        for (int v : new int[]{5, 1, 8, 3, 9, 2, 7, 1, 6}) pq.offer(v);
        System.out.println(pq + " " + pq.peek() + " " + pq.size());
        pq.remove(8);
        System.out.println(pq);
        StringBuilder order = new StringBuilder();
        while (!pq.isEmpty()) order.append(pq.poll()).append(' ');
        System.out.println(order);
        PriorityQueue<int[]> heap = new PriorityQueue<>((x, y) -> x[1] != y[1] ? Integer.compare(y[1], x[1]) : x[0] - y[0]);
        for (int i = 0; i < 8; i++) heap.add(new int[]{i, (i * 7) % 5});
        StringBuilder hs = new StringBuilder();
        for (int[] h : heap) hs.append(h[0]).append(':').append(h[1]).append(' ');
        System.out.println(hs.toString().trim());
        while (heap.size() > 2) heap.poll();
        System.out.println(heap.peek()[0] + " " + heap.size());
        PriorityQueue<String> ps = new PriorityQueue<>(Comparator.comparing(String::length).reversed());
        ps.addAll(List.of("aaa", "b", "cc", "dddd", "ee"));
        System.out.println(ps + " " + ps.poll() + " " + ps);
        PriorityQueue<Integer> fromList = new PriorityQueue<>(List.of(9, 8, 7, 6, 5, 4, 3));
        System.out.println(fromList);
        PriorityQueue<Integer> maxHeap = new PriorityQueue<>(Collections.reverseOrder());
        maxHeap.addAll(Arrays.asList(3, 1, 4, 1, 5, 9, 2, 6));
        System.out.println(maxHeap + " " + maxHeap.poll());
        Iterator<Integer> pit = maxHeap.iterator();
        while (pit.hasNext()) if (pit.next() % 2 == 1) pit.remove();
        System.out.println(maxHeap);
        // ---------------- Arrays & Collections utilities
        int[] nums = {5, 3, 9, 1, 7};
        Arrays.sort(nums);
        System.out.println(Arrays.toString(nums) + " " + Arrays.binarySearch(nums, 7) + " " + Arrays.binarySearch(nums, 4) + " " + Arrays.stream(nums).sum());
        int[] copy = Arrays.copyOf(nums, 7);
        int[] range = Arrays.copyOfRange(nums, 1, 4);
        System.out.println(Arrays.toString(copy) + " " + Arrays.toString(range) + " " + Arrays.equals(nums, copy) + " " + Arrays.hashCode(nums));
        Integer[] boxed = {5, 3, 9, 1, 7};
        Arrays.sort(boxed, Collections.reverseOrder());
        System.out.println(Arrays.toString(boxed));
        String[] strs = {"b", "a", "c"};
        Arrays.sort(strs);
        System.out.println(Arrays.toString(strs) + " " + Arrays.asList(strs) + " " + Arrays.asList(1, 2, 3));
        int[][] grid = new int[3][4];
        for (int[] row : grid) Arrays.fill(row, 7);
        grid[1][2] = 0;
        System.out.println(Arrays.deepToString(grid));
        int[][] intervals = {{1, 3}, {8, 10}, {2, 6}, {15, 18}};
        Arrays.sort(intervals, (x, y) -> x[0] - y[0]);
        System.out.println(Arrays.deepToString(intervals));
        Arrays.sort(intervals, Comparator.comparingInt(x -> -x[1]));
        System.out.println(Arrays.deepToString(intervals));
        long[] longs = {3L, -1L, 2L};
        Arrays.sort(longs);
        double[] dbl = {3.5, -0.0, 0.0, Double.NaN, -2};
        Arrays.sort(dbl);
        char[] cha = {'z', 'a', 'm'};
        Arrays.sort(cha);
        boolean[] bools = new boolean[3];
        bools[1] = true;
        System.out.println(Arrays.toString(longs) + " " + Arrays.toString(dbl) + " " + Arrays.toString(cha) + " " + Arrays.toString(bools));
        int[] part = {9, 8, 7, 6, 5, 4};
        Arrays.sort(part, 1, 4);
        Arrays.fill(part, 4, 6, 0);
        System.out.println(Arrays.toString(part));
        List<Integer> nc = Collections.nCopies(3, 7);
        List<Integer> unm = Collections.unmodifiableList(new ArrayList<>(nc));
        System.out.println(nc + " " + unm + " " + Collections.emptyList() + " " + Collections.singletonList(5));
        try { unm.add(1); } catch (UnsupportedOperationException e) { System.out.println("unmodifiable"); }
        try { List.of(1, 2).add(3); } catch (UnsupportedOperationException e) { System.out.println("immutable"); }
        try { Arrays.asList(1, 2).add(3); } catch (UnsupportedOperationException e) { System.out.println("fixed-size"); }
        List<Integer> asl = Arrays.asList(4, 5, 6);
        asl.set(0, 40);
        System.out.println(asl);
        List<Integer> rot = new ArrayList<>(List.of(1, 2, 3, 4, 5));
        Collections.rotate(rot, 2);
        System.out.println(rot + " " + Collections.disjoint(rot, List.of(9)));
        List<Integer> shuffled = new ArrayList<>(List.of(1, 2, 3, 4, 5, 6, 7, 8));
        Collections.shuffle(shuffled, new Random(42));
        System.out.println(shuffled);
        Random rnd = new Random(7);
        StringBuilder rs = new StringBuilder();
        for (int i = 0; i < 5; i++) rs.append(rnd.nextInt(100)).append(' ');
        rs.append(rnd.nextInt()).append(' ').append(rnd.nextLong()).append(' ').append(rnd.nextBoolean()).append(' ').append(rnd.nextDouble()).append(' ').append(rnd.nextInt(5, 10));
        System.out.println(rs);
        // ---------------- concurrent modification
        List<Integer> cm = new ArrayList<>(List.of(1, 2, 3, 4));
        try { for (Integer v : cm) if (v == 2) cm.remove(v); } catch (ConcurrentModificationException e) { System.out.println("CME " + cm); }
        List<Integer> cm2 = new ArrayList<>(List.of(1, 2, 3));
        for (Integer v : cm2) if (v == 2) cm2.remove(v);
        System.out.println("no CME " + cm2);
        try { new ArrayList<Integer>().get(0); } catch (IndexOutOfBoundsException e) { System.out.println(e.getMessage()); }
        try { new ArrayDeque<Integer>().pop(); } catch (NoSuchElementException e) { System.out.println("NSEE " + e.getMessage()); }
        try { new ArrayDeque<Integer>().add(null); } catch (NullPointerException e) { System.out.println("NPE"); }
        try { new LinkedList<Integer>().getFirst(); } catch (NoSuchElementException e) { System.out.println("NSEE2"); }
        try { Iterator<Integer> e2 = new ArrayList<>(List.of(1)).iterator(); e2.remove(); } catch (IllegalStateException e) { System.out.println("ISE"); }
    }
}

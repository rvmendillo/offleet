import java.util.*;
import java.util.function.*;
import java.util.stream.*;

public class T07Streams {
    record Emp(String name, String dept, int age, double salary) {}

    static int apply(IntBinaryOperator op, int a, int b) { return op.applyAsInt(a, b); }
    static <T, R> List<R> mapAll(List<T> xs, Function<? super T, ? extends R> f) {
        List<R> out = new ArrayList<>();
        for (T x : xs) out.add(f.apply(x));
        return out;
    }

    public static void main(String[] args) {
        int[] nums = {5, 3, 8, 1, 9, 2, 7};
        System.out.println(Arrays.stream(nums).sum() + " " + Arrays.stream(nums).max().getAsInt() + " " + Arrays.stream(nums).min().getAsInt() + " " + Arrays.stream(nums).average().getAsDouble() + " " + Arrays.stream(nums).count());
        System.out.println(Arrays.toString(Arrays.stream(nums).filter(x -> x % 2 == 1).map(x -> x * x).sorted().toArray()));
        System.out.println(IntStream.range(0, 5).boxed().collect(Collectors.toList()) + " " + IntStream.rangeClosed(1, 5).reduce(1, (a, b) -> a * b) + " " + IntStream.of(3, 1, 2).sorted().boxed().toList());
        System.out.println(IntStream.range(0, 20).filter(i -> i % 3 == 0).mapToObj(Integer::toString).collect(Collectors.joining(",", "[", "]")));
        List<String> words = List.of("banana", "apple", "cherry", "date", "fig", "apple", "grape");
        System.out.println(words.stream().distinct().sorted().collect(Collectors.toList()));
        System.out.println(words.stream().sorted(Comparator.comparing(String::length).thenComparing(Comparator.naturalOrder())).toList());
        System.out.println(words.stream().map(String::toUpperCase).filter(w -> w.length() > 4).collect(Collectors.joining("|")));
        System.out.println(words.stream().collect(Collectors.groupingBy(String::length)));
        Map<Character, Long> byFirst = words.stream().collect(Collectors.groupingBy(w -> w.charAt(0), TreeMap::new, Collectors.counting()));
        System.out.println(byFirst);
        Map<Integer, Long> byLen = words.stream().collect(Collectors.groupingBy(String::length, Collectors.counting()));
        System.out.println(byLen);
        System.out.println(words.stream().collect(Collectors.toMap(w -> w, String::length, (a, b) -> a + b)));
        System.out.println(words.stream().anyMatch(w -> w.startsWith("g")) + " " + words.stream().allMatch(w -> w.length() > 2) + " " + words.stream().noneMatch(String::isEmpty));
        System.out.println(words.stream().findFirst().get() + " " + words.stream().skip(2).limit(3).toList() + " " + words.stream().count() + " " + words.stream().mapToInt(String::length).sum());
        System.out.println(words.stream().max(Comparator.naturalOrder()).get() + " " + words.stream().min(Comparator.comparingInt(String::length)).orElse("none") + " " + Stream.of("x", "y").reduce("", String::concat));
        Optional<String> none = words.stream().filter(w -> w.length() > 10).findAny();
        System.out.println(none.isPresent() + " " + none.orElse("default") + " " + none.map(String::length).orElse(-1) + " " + Optional.of("v").map(s -> s + "!").get() + " " + none);
        List<List<Integer>> nested = List.of(List.of(1, 2), List.of(3), List.of(), List.of(4, 5, 6));
        System.out.println(nested.stream().flatMap(List::stream).map(x -> x * 10).collect(Collectors.toList()) + " " + nested.stream().mapToInt(List::size).max().getAsInt());
        System.out.println(Stream.of(5, 3, 5, 1).collect(Collectors.toSet()) + " " + Stream.of("a", "b").collect(Collectors.toCollection(ArrayDeque::new)));
        System.out.println(IntStream.range(0, 10).boxed().collect(Collectors.partitioningBy(x -> x % 2 == 0)));
        List<Emp> emps = List.of(new Emp("Ann", "eng", 30, 120.5), new Emp("Bob", "eng", 45, 99.0), new Emp("Cid", "ops", 28, 70.25), new Emp("Dee", "ops", 50, 88.0), new Emp("Eve", "hr", 35, 60.0));
        System.out.println(emps.stream().sorted(Comparator.comparing(Emp::dept).thenComparing(Emp::salary, Comparator.reverseOrder())).map(Emp::name).toList());
        Map<String, List<String>> byDept = emps.stream().collect(Collectors.groupingBy(Emp::dept, TreeMap::new, Collectors.mapping(Emp::name, Collectors.toList())));
        System.out.println(byDept);
        System.out.println(emps.stream().collect(Collectors.groupingBy(Emp::dept, Collectors.summingInt(Emp::age))));
        System.out.println(emps.stream().mapToDouble(Emp::salary).sum() + " " + emps.stream().mapToInt(Emp::age).average().orElse(0) + " " + emps.stream().collect(Collectors.averagingInt(Emp::age)));
        System.out.println(emps.stream().max(Comparator.comparingDouble(Emp::salary)).map(Emp::name).orElse("?") + " " + emps.stream().filter(e -> e.age() > 30).count());
        Function<Integer, Integer> dbl = x -> x * 2, inc = x -> x + 1;
        System.out.println(dbl.andThen(inc).apply(5) + " " + dbl.compose(inc).apply(5) + " " + Function.<Integer>identity().apply(7));
        Predicate<String> longW = w -> w.length() > 4, hasA = w -> w.contains("a");
        System.out.println(words.stream().filter(longW.and(hasA)).toList() + " " + words.stream().filter(longW.negate().or(hasA.negate())).toList() + " " + words.stream().filter(Predicate.not(longW)).count());
        BiFunction<Integer, Integer, Integer> add = Integer::sum;
        BinaryOperator<Integer> mx = BinaryOperator.maxBy(Comparator.naturalOrder());
        Supplier<Map<String, Integer>> ms = HashMap::new;
        Consumer<List<Integer>> addOne = l -> l.add(1);
        List<Integer> target = new ArrayList<>();
        addOne.andThen(l -> l.add(2)).accept(target);
        System.out.println(add.apply(2, 3) + " " + add.andThen(x -> x * 10).apply(1, 1) + " " + mx.apply(4, 9) + " " + ms.get().size() + " " + target);
        System.out.println(apply((a, b) -> a % b, 17, 5) + " " + apply(Math::max, 3, 9) + " " + apply(Integer::compare, 1, 2) + " " + mapAll(words, String::length));
        UnaryOperator<String> twice = s -> s + s;
        IntUnaryOperator sq = x -> x * x;
        IntPredicate even = x -> x % 2 == 0;
        ToIntFunction<String> l = String::length;
        IntFunction<String> stars = "*"::repeat;
        System.out.println(twice.apply("ab") + " " + sq.applyAsInt(7) + " " + even.test(4) + " " + l.applyAsInt("hello") + " " + stars.apply(3));
        List<Integer> sorted = new ArrayList<>(List.of(5, -3, 2, -8, 1));
        sorted.sort(Comparator.comparingInt(Math::abs));
        System.out.println(sorted);
        sorted.sort(Comparator.<Integer>reverseOrder().thenComparing(Comparator.naturalOrder()));
        System.out.println(sorted);
        Integer[] boxed = {3, 1, 2};
        Arrays.sort(boxed, (a, b) -> b - a);
        System.out.println(Arrays.toString(boxed) + " " + Arrays.stream(boxed).map(String::valueOf).collect(Collectors.joining("-")));
        String[] arr = words.stream().filter(w -> w.length() == 5).toArray(String[]::new);
        System.out.println(arr.length + " " + Arrays.toString(arr));
        Map<String, Integer> scores = new HashMap<>(Map.of("ann", 3, "bob", 5, "cid", 4));
        System.out.println(scores.entrySet().stream().sorted(Map.Entry.comparingByValue(Comparator.reverseOrder())).map(Map.Entry::getKey).toList());
        scores.replaceAll((k, v) -> v * 10);
        StringBuilder sb = new StringBuilder();
        new TreeMap<>(scores).forEach((k, v) -> sb.append(k).append('=').append(v).append(';'));
        System.out.println(sb);
        List<Integer> evens = IntStream.iterate(0, x -> x + 2).limit(6).boxed().collect(Collectors.toList());
        System.out.println(evens + " " + IntStream.range(0, 5).mapToLong(x -> (long) x * x).sum() + " " + LongStream.rangeClosed(1, 20).reduce(1L, (a, b) -> a * b));
        int[][] grid = {{1, 2}, {3, 4}, {5, 6}};
        System.out.println(Arrays.stream(grid).mapToInt(row -> Arrays.stream(row).sum()).boxed().toList() + " " + Arrays.stream(grid).flatMapToInt(Arrays::stream).sum());
        Runnable[] tasks = new Runnable[3];
        StringBuilder log = new StringBuilder();
        for (int i = 0; i < 3; i++) { final int k = i; tasks[i] = () -> log.append(k); }
        for (Runnable t : tasks) t.run();
        System.out.println(log);
        Comparator<int[]> byFirstThenSecondDesc = Comparator.<int[]>comparingInt(a -> a[0]).thenComparing((a, b) -> b[1] - a[1]);
        List<int[]> pts = new ArrayList<>(List.of(new int[]{2, 1}, new int[]{1, 1}, new int[]{2, 5}, new int[]{1, 9}));
        pts.sort(byFirstThenSecondDesc);
        System.out.println(pts.stream().map(Arrays::toString).collect(Collectors.joining()));
    }
}


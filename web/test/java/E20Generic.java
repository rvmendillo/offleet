import java.util.*;
// EXPECT: compile error
public class E20Generic {
    static void f() { List<Integer> l = new ArrayList<>(); l.add("x"); }
    public static void main(String[] args) { }
}

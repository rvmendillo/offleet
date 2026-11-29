import java.util.*;
// EXPECT: compile error
public class E06Unreachable {
    static int f() { return 1; System.out.println("x"); }
    public static void main(String[] args) { }
}

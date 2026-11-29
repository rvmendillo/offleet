import java.util.*;
// EXPECT: compile error
public class E17Incomparable {
    static boolean f() { return "a" == 5; }
    public static void main(String[] args) { }
}
